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

        var port = GetFreeLoopbackPort();
        var startInfo = new ProcessStartInfo
        {
            FileName = "python",
            WorkingDirectory = AppContext.BaseDirectory,
            UseShellExecute = false,
            CreateNoWindow = true,
            WindowStyle = ProcessWindowStyle.Hidden
        };
        startInfo.ArgumentList.Add(script);
        startInfo.ArgumentList.Add("--port");
        startInfo.ArgumentList.Add(port.ToString());
        _serverProcess = Process.Start(startInfo)
            ?? throw new InvalidOperationException("Python could not start the local CharPage data proxy.");

        var health = new Uri($"http://127.0.0.1:{port}/health");
        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };
        for (var attempt = 0; attempt < 40; attempt++)
        {
            if (_serverProcess.HasExited)
            {
                throw new InvalidOperationException("The local CharPage data proxy exited before it was ready.");
            }

            try
            {
                using var response = await client.GetAsync(health);
                if (response.IsSuccessStatusCode)
                {
                    return new Uri($"http://127.0.0.1:{port}/");
                }
            }
            catch (HttpRequestException)
            {
                // The server is still starting; retry below.
            }
            catch (TaskCanceledException)
            {
                // The server is still starting; retry below.
            }

            await Task.Delay(200);
        }

        throw new TimeoutException("The local CharPage data proxy did not become ready.");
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
