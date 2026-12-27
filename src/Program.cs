using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AqwCharPageDesktop;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new CharPageWindow());
    }
}

internal sealed class CharPageWindow : Form
{
    private readonly WebView2 _webView = new() { Dock = DockStyle.Fill };
    private Process? _serverProcess;
    private Uri? _viewerUri;
    private readonly object _serverLogLock = new();
    private readonly string _serverLogPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AQWCharPageDesktop",
        "charpage_server.log");

    private void LogServer(string message)
    {
        try
        {
            lock (_serverLogLock)
            {
                Directory.CreateDirectory(Path.GetDirectoryName(_serverLogPath)!);
                File.AppendAllText(_serverLogPath, $"{DateTimeOffset.Now:O} {message}{Environment.NewLine}");
            }
        }
        catch { }
    }

    public CharPageWindow()
    {
        Text = "AQW CharPage — Ruffle Desktop";
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(1080, 760);
        ClientSize = new Size(1360, 920);
        BackColor = Color.FromArgb(21, 17, 29);
        Controls.Add(_webView);
        Shown += OnShownAsync;
        FormClosed += OnClosed;
    }

    private async void OnShownAsync(object? sender, EventArgs e)
    {
        try
        {
            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AQWCharPageDesktop",
                "WebView2");
            Directory.CreateDirectory(userData);
            var environment = await CoreWebView2Environment.CreateAsync(null, userData);
            await _webView.EnsureCoreWebView2Async(environment);
            _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _webView.CoreWebView2.Settings.IsZoomControlEnabled = false;
            _webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _webView.CoreWebView2.NewWindowRequested += OnNewWindowRequested;

            _viewerUri = await StartViewerServerAsync();
            _webView.Source = _viewerUri;
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                this,
                "The desktop viewer could not start. Check that Python 3 and the Microsoft Edge WebView2 Runtime are installed.\n\n" + ex.Message,
                "AQW CharPage startup failed",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            Close();
        }
    }

    private static void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        e.Handled = true;
        if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            return;
        }

        try
        {
            Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
        }
        catch
        {
            // Keep an external-link failure from disrupting the embedded viewer.
        }
    }

    private async Task<Uri> StartViewerServerAsync()
    {
        var script = Path.Combine(AppContext.BaseDirectory, "charpage_server.py");
        var html = Path.Combine(AppContext.BaseDirectory, "Eebiru_Character_Ruffle.html");
        if (!File.Exists(script) || !File.Exists(html))
        {
            throw new FileNotFoundException("The embedded viewer files are missing from the desktop app folder.");
        }

        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };
        var launchers = new[]
        {
            (FileName: "py", Prefix: new[] { "-3" }),
            (FileName: "python", Prefix: Array.Empty<string>())
        };

        foreach (var launcher in launchers)
        {
            var port = GetFreeLoopbackPort();
            var startInfo = new ProcessStartInfo
            {
                FileName = launcher.FileName,
                WorkingDirectory = AppContext.BaseDirectory,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            foreach (var argument in launcher.Prefix)
                startInfo.ArgumentList.Add(argument);
            startInfo.ArgumentList.Add(script);
            startInfo.ArgumentList.Add("--port");
            startInfo.ArgumentList.Add(port.ToString());

            try
            {
                _serverProcess = Process.Start(startInfo);
            }
            catch (System.ComponentModel.Win32Exception)
            {
                continue;
            }

            if (_serverProcess is null)
                continue;

            var process = _serverProcess;
            process.OutputDataReceived += (_, args) =>
            {
                if (!string.IsNullOrWhiteSpace(args.Data)) LogServer($"stdout: {args.Data}");
            };
            process.ErrorDataReceived += (_, args) =>
            {
                if (!string.IsNullOrWhiteSpace(args.Data)) LogServer($"stderr: {args.Data}");
            };
            process.EnableRaisingEvents = true;
            process.Exited += (_, _) => LogServer($"proxy process exited with code {process.ExitCode}");
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            LogServer($"started {launcher.FileName} on 127.0.0.1:{port} (pid {process.Id})");

            var health = new Uri($"http://127.0.0.1:{port}/health");
            for (var attempt = 0; attempt < 40; attempt++)
            {
                if (_serverProcess.HasExited)
                    break;

                try
                {
                    using var response = await client.GetAsync(health);
                    if (response.IsSuccessStatusCode)
                    {
                        LogServer($"health check succeeded at {health}");
                        return new Uri($"http://127.0.0.1:{port}/");
                    }
                    LogServer($"health check returned HTTP {(int)response.StatusCode}");
                }
                catch (HttpRequestException) { }
                catch (TaskCanceledException) { }

                await Task.Delay(200);
            }

            try
            {
                if (!_serverProcess.HasExited)
                    _serverProcess.Kill(entireProcessTree: true);
            }
            catch { }
            LogServer($"{launcher.FileName} did not become ready; trying next launcher");
            _serverProcess.Dispose();
            _serverProcess = null;
        }

        throw new InvalidOperationException("Could not start the local CharPage data proxy with either 'py -3' or 'python'. Install Python 3, then restart the desktop app.");
    }

    private static int GetFreeLoopbackPort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();
        return port;
    }

    private void OnClosed(object? sender, FormClosedEventArgs e)
    {
        try
        {
            if (_serverProcess is { HasExited: false })
            {
                _serverProcess.Kill(entireProcessTree: true);
                _serverProcess.WaitForExit(1500);
            }
        }
        catch
        {
            // Closing the desktop window should not be blocked by server cleanup.
        }
        finally
        {
            _serverProcess?.Dispose();
        }
    }
}
