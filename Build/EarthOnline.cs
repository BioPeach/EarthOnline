using System;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Net;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("地球online")]
[assembly: AssemblyDescription("地球online · 个人成长与生活管理")]
[assembly: AssemblyProduct("地球online")]
[assembly: AssemblyVersion("1.1.2.0")]
[assembly: AssemblyFileVersion("1.1.2.0")]
[assembly: ComVisible(false)]

internal static class EarthOnline {
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
    const string Url = "http://127.0.0.1:17863/";
    static string Under(string part) { return Path.Combine(Root, part); }
    static string Quote(string part) { return "\"" + part + "\""; }

    static bool IsReady() {
        var req = (HttpWebRequest)WebRequest.Create(Url + "state");
        req.Proxy = null;
        req.AllowAutoRedirect = false;
        req.KeepAlive = false;
        req.Method = "POST";
        req.Headers["X-Earth"] = "1";
        req.ContentType = "application/json";
        req.ContentLength = 2;
        req.Timeout = 1400;
        req.ReadWriteTimeout = 2200;
        try {
            using (var body = req.GetRequestStream()) { body.WriteByte(123); body.WriteByte(125); }
            using (var res = (HttpWebResponse)req.GetResponse())
            using (var reader = new StreamReader(res.GetResponseStream(), Encoding.UTF8)) {
                string data = reader.ReadToEnd();
                return data.IndexOf("\"bridge\":\"" + Under("bridge.mjs").Replace("\\","\\\\") + "\"", StringComparison.OrdinalIgnoreCase) >= 0;
            }
        } catch (WebException ex) {
            if (ex.Response != null) ex.Response.Close();
            return false;
        }
    }

    static void ApplyPendingUpdate() {
        if (!File.Exists(Under(@"data\update\payload"))) return;
        var start=new ProcessStartInfo(Under(@"runtime\node.exe"), "--no-warnings " + Quote(Under("install.mjs")));
        start.WorkingDirectory=Root;
        start.UseShellExecute=false;
        start.CreateNoWindow=true;
        start.WindowStyle=ProcessWindowStyle.Hidden;
        start.EnvironmentVariables.Remove("EARTH_HOME");
        start.EnvironmentVariables.Remove("EARTH_PORT");
        using(var setup=Process.Start(start)) {
            if(!setup.WaitForExit(60000)) throw new IOException("升级仍在进行，请稍后再次启动。");
        }
    }

    static void EnsureService() {
        if (IsReady()) return;
        string node = Under(@"runtime\node.exe");
        if (!File.Exists(node) || !File.Exists(Under("server.mjs")))
            throw new IOException("找不到运行环境。请把地球online.exe 与 runtime、public、server.mjs 保存在同一目录。");
        var start = new ProcessStartInfo(node, "--no-warnings " + Quote(Under("server.mjs")));
        start.WorkingDirectory = Root;
        start.UseShellExecute = false;
        start.CreateNoWindow = true;
        start.WindowStyle = ProcessWindowStyle.Hidden;
        start.EnvironmentVariables.Remove("EARTH_HOME");
        start.EnvironmentVariables.Remove("EARTH_PORT");
        using (var process = Process.Start(start)) {
            for (int i=0; i<30; i++) {
                Thread.Sleep(180);
                if (IsReady()) return;
                if (process.HasExited) break;
            }
        }
        throw new IOException("本机服务启动失败。请检查 17863 端口是否被其他程序占用，以及 data 文件夹是否可写。");
    }

    static string FindEdge() {
        foreach (var location in new [] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.LocalApplicationData }) {
            string exe = Path.Combine(Environment.GetFolderPath(location), @"Microsoft\Edge\Application\msedge.exe");
            if (File.Exists(exe)) return exe;
        }
        throw new FileNotFoundException("未找到 Microsoft Edge，无法打开应用窗口。");
    }

    [STAThread]
    static int Main(string[] args) {
        bool checkOnly = args.Length == 1 && args[0] == "--check";
        try {
            string edge = FindEdge();
            Environment.SetEnvironmentVariable("EARTH_DESKTOP", checkOnly ? "check" : "app");
            using (var gate = new Mutex(false, @"Local\EarthOnlineStartup17863")) {
                try { if (!gate.WaitOne(0)) return 0; } catch (AbandonedMutexException) {}
                try {
                    if (!IsReady()) ApplyPendingUpdate();
                    EnsureService();
                    if (!checkOnly) {
                        string options = "--app=" + Url + " --no-first-run --no-default-browser-check --disable-sync --disable-background-mode"
                            + " --user-data-dir=" + Quote(Under(@"data\edge"))
                            + " --disk-cache-dir=" + Quote(Under(@"data\cache"));
                        var open = new ProcessStartInfo(edge, options);
                        open.WorkingDirectory = Root;
                        open.UseShellExecute = false;
                        using (var window = Process.Start(open)) {}
                    }
                } finally { gate.ReleaseMutex(); }
            }
            return 0;
        } catch (Exception ex) {
            if (!checkOnly) MessageBox.Show(ex.Message, "地球online", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
