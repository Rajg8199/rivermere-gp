// Rivermere GP for Windows: one window that runs the game from inside the app. Nothing is loaded from the internet.
// The picture comes from WebView2, the web engine that belongs to Windows 11 and is there on most Windows 10 computers.
using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace RivermereGP
{
    internal static class Program
    {
        public const string GameName = "Rivermere GP";
        private const string EnginePage = "https://developer.microsoft.com/microsoft-edge/webview2/consumer";

        [STAThread]
        private static void Main()
        {
            // one game at a time: a second start only brings the window of the first to the front. The installer looks for this name too
            bool first;
            using (var only = new Mutex(true, "games.rivermere.gp", out first))
            {
                if (!first && Rehearsal.Current == null) { Native.CallTheOther(); return; }

                // the web engine paints its window in this colour until the game is there. Set later, it would still flash white at first
                Environment.SetEnvironmentVariable("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "FF07080A");
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
                Application.ThreadException += (sender, e) => Stop(e.Exception);
                AppDomain.CurrentDomain.UnhandledException += (sender, e) => Notes.Say("STOPPED " + e.ExceptionObject);

                if (!EngineIsThere()) return;
                try { Application.Run(new RaceWindow()); }
                catch (Exception trouble) { Stop(trouble); }
                GC.KeepAlive(only);
            }
        }

        private static bool EngineIsThere()
        {
            try
            {
                Notes.Say("WebView2 " + CoreWebView2Environment.GetAvailableBrowserVersionString(null));
                return true;
            }
            catch (WebView2RuntimeNotFoundException)
            {
                Notes.Say("WebView2 is missing");
                Environment.ExitCode = 2;
                if (Rehearsal.Current != null) return false;
                var answer = MessageBox.Show(
                    "The game needs WebView2 from Microsoft, and this computer does not have it yet.\n\n" +
                    "Press OK to open Microsoft's page. Download WebView2 there, run the small file, and start the game again.",
                    GameName, MessageBoxButtons.OKCancel, MessageBoxIcon.Information);
                if (answer == DialogResult.OK) OpenOutside(EnginePage);
                return false;
            }
        }

        /// Something went wrong that the game cannot get over by itself.
        public static void Stop(Exception trouble)
        {
            Notes.Say("STOPPED " + trouble);
            Environment.ExitCode = 1;
            if (Rehearsal.Current == null)
                MessageBox.Show("The game had to stop.\n\n" + trouble.Message + "\n\nThe details are in " + Notes.Place, GameName, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Application.Exit();
        }

        /// Pages that do not belong to the game open in the player's own browser.
        public static void OpenOutside(string address)
        {
            if (!Uri.TryCreate(address, UriKind.Absolute, out var page) || (page.Scheme != Uri.UriSchemeHttps && page.Scheme != Uri.UriSchemeHttp)) return;
            try { Process.Start(new ProcessStartInfo(page.AbsoluteUri) { UseShellExecute = true }); }
            catch (Exception e) { Notes.Say("could not open " + page.Host + ": " + e.Message); }
        }
    }

    /// Where the app keeps what it has to remember, and a few lines about the last start, for when something goes wrong.
    internal static class Notes
    {
        public static readonly string Folder = Rehearsal.Current != null ? Rehearsal.Current.Data
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Program.GameName);
        public static readonly string Place = Rehearsal.Current != null ? Rehearsal.Current.Log : Path.Combine(Folder, "log.txt");
        private static bool begun;

        public static void Say(string line)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(Place));
                var text = DateTime.Now.ToString("HH:mm:ss.fff ", CultureInfo.InvariantCulture) + line + Environment.NewLine;
                if (begun) { File.AppendAllText(Place, text); return; }
                begun = true;
                File.WriteAllText(Place, Program.GameName + " " + Application.ProductVersion + ", " + Environment.OSVersion.VersionString + (Environment.Is64BitProcess ? ", 64 bit" : ", 32 bit") + Environment.NewLine + text);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { /* a game without notes is still a game */ }
        }
    }

    internal sealed class RaceWindow : Form
    {
        // The game has an address of its own, because saved progress belongs to an address: this one must never change. Names that end in .example can never be a real website
        private const string Host = "rivermere-gp.example";
        private static readonly Color Ink = Color.FromArgb(7, 8, 10);

        private readonly Rehearsal test = Rehearsal.Current;
        private WebView2 page;
        private bool filled, knowsHow, awake;
        private Rectangle before;
        private FormWindowState beforeState;
        private FormBorderStyle beforeFrame = FormBorderStyle.Sizable;
        private DateTime turned, firstFailure;
        private int failures;

        public RaceWindow()
        {
            BackColor = Ink;
            using (var picture = typeof(RaceWindow).Assembly.GetManifestResourceStream("icon.ico")) Icon = new Icon(picture);
            Remember();
            Rename();
        }

        // ---- the window: dark from the first moment, and where it was the last time

        private static string PlaceFile { get { return Path.Combine(Notes.Folder, "window.txt"); } }

        private void Remember()
        {
            var scale = DeviceDpi / 96f;
            var area = Screen.PrimaryScreen.WorkingArea;
            var size = new Size(Math.Min(area.Width, (int)(1280 * scale)), Math.Min(area.Height, (int)(800 * scale)));
            var maximized = true;
            var whole = false;
            StartPosition = FormStartPosition.Manual;
            MinimumSize = new Size(Math.Min(area.Width, (int)(800 * scale)), Math.Min(area.Height, (int)(500 * scale)));
            before = new Rectangle(area.X + (area.Width - size.Width) / 2, area.Y + (area.Height - size.Height) / 2, size.Width, size.Height);
            if (test != null)
            {
                // a test says how large the page should be
                FormBorderStyle = FormBorderStyle.None;
                MinimumSize = Size.Empty;
                Bounds = test.Size.IsEmpty ? before : new Rectangle(area.Location, test.Size);
                return;
            }
            try
            {
                var n = File.ReadAllText(PlaceFile).Trim().Split(' ').Select(word => int.Parse(word, CultureInfo.InvariantCulture)).ToArray();
                var old = new Rectangle(n[0], n[1], n[2], n[3]);
                // the screen it was on may be gone
                if (Screen.AllScreens.Any(screen => { var seen = Rectangle.Intersect(screen.WorkingArea, old); return seen.Width > 200 && seen.Height > 100; })) before = old;
                maximized = n[4] == 1;
                whole = n[5] == 1;
                knowsHow = true;
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is FormatException || e is OverflowException || e is IndexOutOfRangeException) { /* the first start */ }
            Bounds = before;
            beforeState = maximized ? FormWindowState.Maximized : FormWindowState.Normal;
            WindowState = beforeState;
            if (whole) Fill(true);
        }

        private void Keep()
        {
            if (test != null) return;
            var state = filled ? beforeState : WindowState == FormWindowState.Minimized ? FormWindowState.Normal : WindowState;
            var place = filled ? before : WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            var numbers = new[] { place.X, place.Y, place.Width, place.Height, state == FormWindowState.Maximized ? 1 : 0, filled ? 1 : 0 };
            try
            {
                Directory.CreateDirectory(Notes.Folder);
                File.WriteAllText(PlaceFile, string.Join(" ", numbers.Select(number => number.ToString(CultureInfo.InvariantCulture))));
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { Notes.Say("the place of the window was not kept: " + e.Message); }
        }

        /// The whole screen, without a frame and above the taskbar, or back to the window as it was.
        private void Fill(bool on)
        {
            if (on == filled) return;
            if (on)
            {
                beforeState = WindowState == FormWindowState.Minimized ? FormWindowState.Normal : WindowState;
                before = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
                beforeFrame = FormBorderStyle;
                filled = true;
                WindowState = FormWindowState.Normal; // a window that is maximized already would leave room for the taskbar
                FormBorderStyle = FormBorderStyle.None;
                WindowState = FormWindowState.Maximized;
            }
            else
            {
                filled = false;
                WindowState = FormWindowState.Normal;
                FormBorderStyle = beforeFrame;
                Bounds = before;
                WindowState = beforeState;
            }
        }

        /// F11 or Alt and Enter. The key can arrive through the window and through the page: it counts once.
        private void Turn()
        {
            var now = DateTime.UtcNow;
            if ((now - turned).TotalMilliseconds < 350) return;
            turned = now;
            knowsHow = true;
            Fill(!filled);
            Rename();
            if (page != null) page.Focus();
        }

        private void Rename() { Text = knowsHow || test != null ? Program.GameName : Program.GameName + " (F11 fills the whole screen)"; }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            Native.Darken(Handle, Ink);
        }

        protected override void OnActivated(EventArgs e)
        {
            base.OnActivated(e);
            if (page != null) page.Focus();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            Keep();
            Native.StayAwake(false);
            base.OnFormClosing(e);
        }

        protected override void WndProc(ref Message m)
        {
            const int SystemCommand = 0x0112, KeyMenu = 0xF100;
            // the Alt key alone would open the window's own menu, and the next key would be lost
            if (m.Msg == SystemCommand && (m.WParam.ToInt64() & 0xFFF0) == KeyMenu && m.LParam == IntPtr.Zero) return;
            if (m.Msg == Native.ComeForward && m.Msg != 0)
            {
                if (WindowState == FormWindowState.Minimized) WindowState = filled ? FormWindowState.Maximized : FormWindowState.Normal;
                Activate();
                return;
            }
            base.WndProc(ref m);
        }

        // ---- the page

        protected override async void OnShown(EventArgs e)
        {
            base.OnShown(e);
            try { await Open(); }
            catch (Exception trouble) { Program.Stop(trouble); }
        }

        private async Task Open()
        {
            // the strong graphics chip on laptops that have two, and music that may start by itself
            var asked = "--force_high_performance_gpu --autoplay-policy=no-user-gesture-required" + (test == null ? "" : " --mute-audio " + test.Arguments);
            var engine = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Notes.Folder, "WebView2"), new CoreWebView2EnvironmentOptions { AdditionalBrowserArguments = asked });

            var view = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Ink };
            view.KeyDown += (sender, e) =>
            {
                if (e.KeyCode != Keys.F11 && !(e.KeyCode == Keys.Enter && e.Alt)) return;
                e.Handled = true;
                BeginInvoke(new Action(Turn)); // the engine waits while a key is handled, so the window only changes afterwards
            };
            Controls.Add(view);
            page = view;
            ActiveControl = view;
            await view.EnsureCoreWebView2Async(engine);

            var core = view.CoreWebView2;
            var rules = core.Settings;
            rules.AreBrowserAcceleratorKeysEnabled = false; // no F5, Ctrl+W, Ctrl+P or zoom in the middle of a race
            rules.AreDefaultContextMenusEnabled = false;
            rules.AreDevToolsEnabled = false;
            rules.AreHostObjectsAllowed = false;
            rules.IsReputationCheckingRequired = false; // there is only one page and it is in this folder: no need to ask Microsoft about it
            rules.IsStatusBarEnabled = false;
            rules.IsZoomControlEnabled = false;
            rules.IsPinchZoomEnabled = false;
            rules.IsSwipeNavigationEnabled = false;
            rules.IsGeneralAutofillEnabled = false;
            rules.IsPasswordAutosaveEnabled = false;

            var files = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "game");
            if (!File.Exists(Path.Combine(files, "game.html"))) throw new FileNotFoundException("The files of the game are missing. Please install it again.");
            core.SetVirtualHostNameToFolderMapping(Host, files, CoreWebView2HostResourceAccessKind.Deny);

            core.NavigationStarting += (sender, e) => { if (IsOurs(e.Uri)) return; e.Cancel = true; if (e.IsUserInitiated) Program.OpenOutside(e.Uri); };
            core.FrameNavigationStarting += (sender, e) => { if (!IsOurs(e.Uri)) e.Cancel = true; };
            core.NewWindowRequested += (sender, e) => { e.Handled = true; if (e.IsUserInitiated) Program.OpenOutside(e.Uri); };
            // the game takes photographs one after another and plays music; it never needs a camera, a microphone or a place
            core.PermissionRequested += (sender, e) => { e.State = e.PermissionKind == CoreWebView2PermissionKind.MultipleAutomaticDownloads || e.PermissionKind == CoreWebView2PermissionKind.Autoplay ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny; };
            core.ContainsFullScreenElementChanged += (sender, e) => { if (core.ContainsFullScreenElement != filled) BeginInvoke(new Action(Turn)); };
            core.WindowCloseRequested += (sender, e) => Close();
            core.DownloadStarting += TakePhoto;
            core.WebMessageReceived += Hear;
            core.ProcessFailed += Recover;
            await core.AddScriptToExecuteOnDocumentCreatedAsync(Resource("door.js"));

            if (test != null) { await Rehearse(core); return; }
            core.Navigate(Address(""));
            view.Focus();
        }

        // each version has an address line of its own, so that the engine never shows a copy it has kept of an older one
        private static string Address(string more) { return "https://" + Host + "/game.html?app=" + Application.ProductVersion + more; }

        private static bool IsOurs(string address) { return Uri.TryCreate(address, UriKind.Absolute, out var page) && (page.Host == Host || page.Scheme == "about" || page.Scheme == "blob"); }

        private static string Resource(string name)
        {
            using (var stream = typeof(RaceWindow).Assembly.GetManifestResourceStream(name))
            using (var reader = new StreamReader(stream, Encoding.UTF8)) return reader.ReadToEnd();
        }

        /// What the page says it is doing: menu, play, pause and so on. See door.js.
        private void Hear(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            string word;
            try { word = e.TryGetWebMessageAsString(); } catch (ArgumentException) { return; }
            // whatever changes the window or presses keys waits until the engine is done with this message
            if (word == "whole screen") { BeginInvoke(new Action(Turn)); return; }
            if (word.StartsWith("test:", StringComparison.Ordinal)) { if (test != null) BeginInvoke(new Action(() => Act(word.Split(new[] { ':' }, 3)))); return; }
            // while a race is on the screen stays awake, for players with a controller
            var racing = word != "menu" && word != "pause" && word != "results";
            if (racing == awake) return;
            awake = racing;
            Native.StayAwake(racing);
        }

        /// A photograph taken in the game goes to Pictures, into a folder of its own, and the page says so.
        private void TakePhoto(object sender, CoreWebView2DownloadStartingEventArgs e)
        {
            var name = Path.GetFileName(e.ResultFilePath);
            if (!name.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase)) { e.Cancel = true; return; }
            var folder = Path.Combine(test != null ? test.Data : Environment.GetFolderPath(Environment.SpecialFolder.MyPictures), Program.GameName);
            try { Directory.CreateDirectory(folder); }
            catch (Exception trouble) when (trouble is IOException || trouble is UnauthorizedAccessException || trouble is ArgumentException) { Notes.Say("no folder for photographs: " + trouble.Message); return; } // then it goes to the downloads, as in a browser
            var file = Path.Combine(folder, name);
            for (var n = 2; File.Exists(file); n++) file = Path.Combine(folder, Path.GetFileNameWithoutExtension(name) + " " + n.ToString(CultureInfo.InvariantCulture) + ".jpg");
            e.ResultFilePath = file;
            e.Handled = true; // no window about downloads over the picture
            var core = (CoreWebView2)sender;
            var download = e.DownloadOperation;
            download.StateChanged += async (which, change) =>
            {
                if (download.State == CoreWebView2DownloadState.InProgress) return;
                var there = download.State == CoreWebView2DownloadState.Completed;
                try
                {
                    Notes.Say(there ? "PHOTO " + new FileInfo(file).Length + " bytes, " + Path.GetFileName(file) : "PHOTO not saved: " + download.InterruptReason);
                    await core.ExecuteScriptAsync("{ const t = document.getElementById('phDone'); if (t) t.textContent = " + Json(there ? "Saved in Pictures, folder " + Program.GameName : "The picture could not be saved") + "; }");
                }
                catch (Exception trouble) when (trouble is IOException || trouble is InvalidOperationException || trouble is COMException) { /* the window was closed meanwhile */ }
            };
        }

        /// The engine consists of several programs. When one of them fails the game begins again instead of showing an empty window. Progress is already saved.
        private void Recover(object sender, CoreWebView2ProcessFailedEventArgs e)
        {
            Notes.Say("FAILED " + e.ProcessFailedKind + ", " + e.Reason + ", " + e.ExitCode);
            if (IsDisposed || Disposing || !IsHandleCreated) return;
            var everything = e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited;
            // the engine renews its helpers by itself, and a page that is busy for a while is not a page that is lost
            if (!everything && e.ProcessFailedKind != CoreWebView2ProcessFailedKind.RenderProcessExited) return;
            var now = DateTime.UtcNow;
            if ((now - firstFailure).TotalMinutes > 3) { firstFailure = now; failures = 0; }
            if (++failures > 4) { Program.Stop(new InvalidOperationException("The picture failed several times in a row. A newer driver for the graphics chip often helps.")); return; }
            // not from inside the engine's own message: it has to finish that first
            BeginInvoke(new Action(async () =>
            {
                try
                {
                    if (!everything) { page.CoreWebView2.Navigate(Address(test == null ? "" : test.Query)); return; }
                    var old = page;
                    page = null;
                    Controls.Remove(old);
                    try { old.Dispose(); } catch (Exception trouble) when (trouble is InvalidOperationException || trouble is COMException) { /* there is nothing left of it to clean up */ }
                    await Open();
                }
                catch (Exception trouble) { Program.Stop(trouble); }
            }));
        }

        private static string Json(string text)
        {
            var b = new StringBuilder("\"");
            foreach (var c in text)
            {
                if (c == '"' || c == '\\') b.Append('\\').Append(c);
                else if (c < ' ' || c > '~') b.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
                else b.Append(c);
            }
            return b.Append('"').ToString();
        }

        // ---- tests: the same program, driven by a script. See Rehearsal below

        private async Task Rehearse(CoreWebView2 core)
        {
            foreach (var name in new[] { "Runtime.consoleAPICalled", "Runtime.exceptionThrown", "Log.entryAdded" })
                core.GetDevToolsProtocolEventReceiver(name).DevToolsProtocolEventReceived += (sender, e) => Notes.Say(name + " " + (e.ParameterObjectAsJson.Length > 1500 ? e.ParameterObjectAsJson.Substring(0, 1500) : e.ParameterObjectAsJson));
            await core.CallDevToolsProtocolMethodAsync("Runtime.enable", "{}");
            await core.CallDevToolsProtocolMethodAsync("Log.enable", "{}");

            var limit = new System.Windows.Forms.Timer { Interval = test.Limit * 1000 };
            limit.Tick += (sender, e) => { Notes.Say("TOOK TOO LONG"); Environment.Exit(3); };
            limit.Start();

            await Arrive(core, () => core.Navigate(Address(test.Query)));
            if (test.Crash)
            {
                // the page is killed on purpose: Recover has to bring it back
                await Arrive(core, () => { var lost = core.CallDevToolsProtocolMethodAsync("Page.crash", "{}"); });
                Notes.Say("CAME BACK after a crash");
            }
            page.Focus();

            var script = "(async () => {" + File.ReadAllText(test.Script) + "\n})()";
            var answer = await core.CallDevToolsProtocolMethodAsync("Runtime.evaluate", "{\"expression\":" + Json(script) + ",\"awaitPromise\":true,\"returnByValue\":true,\"userGesture\":true}");
            var failed = answer.Contains("\"exceptionDetails\"");
            Notes.Say((failed ? "SCRIPT FAILED " : "RESULT ") + answer.Replace("\\n", Environment.NewLine + "    "));
            await Shoot(test.Shot);
            Environment.ExitCode = failed ? 1 : 0;
            Close();
        }

        /// Does something that loads the page, and waits until it is there.
        private static async Task Arrive(CoreWebView2 core, Action go)
        {
            var there = new TaskCompletionSource<bool>();
            EventHandler<CoreWebView2NavigationCompletedEventArgs> done = (sender, e) => { if (e.IsSuccess) there.TrySetResult(true); else Notes.Say("NOT LOADED " + e.WebErrorStatus); };
            core.NavigationCompleted += done;
            go();
            await there.Task;
            core.NavigationCompleted -= done;
        }

        private async Task Shoot(string file)
        {
            if (string.IsNullOrEmpty(file)) return;
            using (var stream = File.Create(file)) await page.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, stream);
        }

        /// What a script in the page can ask for, such as chrome.webview.postMessage('test:shot:garage') or 'test:key:{F11}'.
        private async void Act(string[] words)
        {
            try
            {
                switch (words[1])
                {
                    case "shot": await Shoot(test.Shot + "." + words[2] + ".png"); break;
                    case "key": Activate(); page.Focus(); SendKeys.SendWait(words[2]); break; // as if somebody pressed it
                    default: Notes.Say("STATE whole screen " + filled + ", frame " + FormBorderStyle + ", page " + ClientSize.Width + "x" + ClientSize.Height + ", awake " + awake + ", in front " + (ActiveForm == this)); break;
                }
            }
            catch (Exception trouble) { Notes.Say("TEST " + words[1] + ": " + trouble.Message); }
        }
    }

    /// A test drives the finished program through the environment, as in the Mac app. Nothing of this happens in ordinary life.
    ///   RIVERMERE_SCRIPT  a file with JavaScript that runs in the page; what it returns is written down, and then the program ends
    ///   RIVERMERE_LOG     where that is written; RIVERMERE_SHOT: where the picture goes that is taken at the end
    ///   RIVERMERE_SIZE    the size of the page, such as 1280x800; RIVERMERE_QUERY: more for the address, such as &amp;debug=1
    ///   RIVERMERE_ARGS    more words for the web engine; RIVERMERE_DATA: a folder for progress, so that nobody's own is touched
    ///   RIVERMERE_CRASH   kills the page once before the script, to see it come back; RIVERMERE_LIMIT: seconds until a test gives up
    internal sealed class Rehearsal
    {
        public static readonly Rehearsal Current = string.IsNullOrEmpty(Ask("SCRIPT")) ? null : new Rehearsal();
        public readonly string Script = Whole("SCRIPT"), Shot = Whole("SHOT"), Query = Ask("QUERY"), Arguments = Ask("ARGS");
        public readonly string Data = Ask("DATA") != "" ? Whole("DATA") : Path.Combine(Path.GetTempPath(), "Rivermere GP test");
        public readonly string Log;
        public readonly bool Crash = Ask("CRASH") != "";
        public readonly int Limit;
        public readonly Size Size;

        private Rehearsal()
        {
            Log = Ask("LOG") != "" ? Whole("LOG") : Path.Combine(Data, "log.txt");
            Limit = int.TryParse(Ask("LIMIT"), out var seconds) ? seconds : 240;
            var size = Ask("SIZE").Split('x');
            if (size.Length == 2 && int.TryParse(size[0], out var width) && int.TryParse(size[1], out var height)) Size = new Size(width, height);
        }

        private static string Ask(string name) { return Environment.GetEnvironmentVariable("RIVERMERE_" + name) ?? ""; }
        private static string Whole(string name) { var path = Ask(name); return path == "" ? "" : Path.GetFullPath(path); }
    }

    internal static class Native
    {
        /// The word with which a second start calls the window of the first.
        public static readonly int ComeForward = RegisterWindowMessage("games.rivermere.gp.come-forward");

        public static void CallTheOther()
        {
            const int Everybody = 0xFFFF, Anybody = -1;
            AllowSetForegroundWindow(Anybody); // this program was just started, so it may pass the right to be in front on
            PostMessage(new IntPtr(Everybody), ComeForward, IntPtr.Zero, IntPtr.Zero);
        }

        /// A dark title bar; from Windows 11 on in the colour of the game.
        public static void Darken(IntPtr window, Color ink)
        {
            const int DarkMode = 20, CaptionColour = 35;
            var yes = 1;
            var colour = ink.R | ink.G << 8 | ink.B << 16;
            try { DwmSetWindowAttribute(window, DarkMode, ref yes, 4); DwmSetWindowAttribute(window, CaptionColour, ref colour, 4); }
            catch (Exception e) when (e is DllNotFoundException || e is EntryPointNotFoundException) { /* an older Windows keeps its own colours */ }
        }

        public static void StayAwake(bool on)
        {
            const uint Continuous = 0x80000000, Computer = 1, Display = 2;
            SetThreadExecutionState(on ? Continuous | Computer | Display : Continuous);
        }

        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int RegisterWindowMessage(string text);
        [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] private static extern bool PostMessage(IntPtr window, int message, IntPtr w, IntPtr l);
        [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] private static extern bool AllowSetForegroundWindow(int process);
        [DllImport("dwmapi.dll")] private static extern int DwmSetWindowAttribute(IntPtr window, int what, ref int value, int size);
        [DllImport("kernel32.dll")] private static extern uint SetThreadExecutionState(uint state);
    }
}
