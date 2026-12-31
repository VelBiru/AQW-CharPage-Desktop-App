using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Text.Json;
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
    private readonly string _windowPlacementPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AQWCharPageDesktop",
        "window-placement.json");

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
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath) ?? SystemIcons.Application;
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(1080, 760);
        ClientSize = new Size(1360, 920);
        BackColor = Color.FromArgb(21, 17, 29);
        RestoreWindowPlacement();
        Controls.Add(_webView);
        Shown += OnShownAsync;
        FormClosing += (_, _) => SaveWindowPlacement();
        FormClosed += OnClosed;
    }

    private void RestoreWindowPlacement()
    {
        try
        {
            if (!File.Exists(_windowPlacementPath))
                return;

            var placement = JsonSerializer.Deserialize<WindowPlacement>(File.ReadAllText(_windowPlacementPath));
            if (placement is null || placement.Width < MinimumSize.Width || placement.Height < MinimumSize.Height)
                return;

            var bounds = new Rectangle(placement.X, placement.Y, placement.Width, placement.Height);
            var screen = Screen.AllScreens.FirstOrDefault(candidate => candidate.WorkingArea.IntersectsWith(bounds));
            if (screen is null)
                return;

            var workArea = screen.WorkingArea;
            var width = Math.Min(placement.Width, Math.Max(MinimumSize.Width, workArea.Width));
            var height = Math.Min(placement.Height, Math.Max(MinimumSize.Height, workArea.Height));
            var x = Math.Clamp(placement.X, workArea.Left, Math.Max(workArea.Left, workArea.Right - width));
            var y = Math.Clamp(placement.Y, workArea.Top, Math.Max(workArea.Top, workArea.Bottom - height));
            StartPosition = FormStartPosition.Manual;
            Bounds = new Rectangle(x, y, width, height);
            if (placement.Maximized)
                WindowState = FormWindowState.Maximized;
        }
        catch
        {
            // Ignore invalid or unreadable saved window placement and use the default size.
        }
    }

    private void SaveWindowPlacement()
    {
        try
        {
            var bounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            if (bounds.Width < MinimumSize.Width || bounds.Height < MinimumSize.Height)
                return;

            Directory.CreateDirectory(Path.GetDirectoryName(_windowPlacementPath)!);
            var placement = new WindowPlacement(bounds.X, bounds.Y, bounds.Width, bounds.Height, WindowState == FormWindowState.Maximized);
            File.WriteAllText(_windowPlacementPath, JsonSerializer.Serialize(placement));
        }
        catch
        {
            // A settings write failure should not prevent the window from closing.
        }
    }

    private sealed record WindowPlacement(int X, int Y, int Width, int Height, bool Maximized);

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
        var html = Path.Combine(AppContext.BaseDirectory, "pages", "CharacterPage_Ruffle.html");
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
            _viewerUri = new Uri($"http://127.0.0.1:{port}/");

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
                        return _viewerUri!;
                    }
                    LogServer($"health check returned HTTP {(int)response.StatusCode}");
                }
                catch (HttpRequestException) { }
                catch (TaskCanceledException) { }

                await Task.Delay(200);
            }

            StopViewerServer();
            LogServer($"{launcher.FileName} did not become ready; trying next launcher");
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
        StopViewerServer();
    }

    private void StopViewerServer()
    {
        var process = _serverProcess;
        if (process is null)
            return;

        try
        {
            if (!process.HasExited && _viewerUri is not null)
            {
                using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };
                client.PostAsync(new Uri(_viewerUri, "shutdown"), content: null).GetAwaiter().GetResult();
            }
        }
        catch
        {
            // The process may have exited before it could receive its own shutdown request.
        }

        try
        {
            if (!process.HasExited && !process.WaitForExit(3500))
            {
                LogServer($"stopping only the viewer server process (pid {process.Id}) after graceful shutdown timed out");
                process.Kill();
                process.WaitForExit(1000);
            }
        }
        catch { }
        finally
        {
            process.Dispose();
            if (ReferenceEquals(_serverProcess, process))
                _serverProcess = null;
            _viewerUri = null;
        }
    }
}
