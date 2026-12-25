// Окно Windows для автономной модели. Приложение не использует локальный сервер.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("QUADREX-QMS")]
[assembly: AssemblyProduct("QUADREX-QMS")]
[assembly: AssemblyDescription("Модель реактора и квадрупольного масс-спектрометра")]
[assembly: AssemblyCopyright("QUADREX-QMS — MIT")]
[assembly: AssemblyVersion("@VERSION@.0")]
[assembly: AssemblyFileVersion("@VERSION@.0")]
[assembly: AssemblyInformationalVersion("@VERSION@")]
[assembly: ComVisible(false)]

namespace Quadrex {
    internal static class Program {
        internal const string Name = "QUADREX-QMS";
        internal static readonly string Library = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "WebView2");
        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        private static extern int SetCurrentProcessExplicitAppUserModelID(string id);

        // Разрешены только две библиотеки SDK из подкаталога установленного приложения.
        private static Assembly ResolveSdk(object sender, ResolveEventArgs args) {
            var requested = new AssemblyName(args.Name);
            if (requested.Name != "Microsoft.Web.WebView2.Core" && requested.Name != "Microsoft.Web.WebView2.WinForms")
                return null;
            string dll = Path.Combine(Library, requested.Name + ".dll");
            if (!File.Exists(dll) || AssemblyName.GetAssemblyName(dll).FullName != requested.FullName)
                return null;
            return Assembly.LoadFrom(dll);
        }

        [STAThread]
        internal static int Main() {
            SetCurrentProcessExplicitAppUserModelID("org.quadrex.qms");
            AppDomain.CurrentDomain.AssemblyResolve += ResolveSdk;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try {
                RunWindow();
                return 0;
            } catch (Exception) {
                MessageBox.Show("Не удалось открыть программу. Проверьте, что рядом с QUADREX-QMS.exe есть папка WebView2. При необходимости повторите установку в пустую папку.",
                    Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
        }

        // Зависимости формы загружаются после подключения ResolveSdk.
        [MethodImpl(MethodImplOptions.NoInlining)]
        private static void RunWindow() {
            using (var form = new MainWindow()) Application.Run(form);
        }
    }

    internal sealed class MainWindow : Form {
        private const string Origin = "https://quadrex.invalid/";
        private const string RuntimeSite = "https://developer.microsoft.com/microsoft-edge/webview2/#download";
        private readonly WebView2 view = new WebView2();
        private readonly Label loading = new Label();
        private CoreWebView2Environment environment;
        private bool closing, ready, failed;
        private readonly Icon logo;

        internal MainWindow() {
            Text = Program.Name;
            using (Stream stream = Resource("Quadrex.Icon")) logo = new Icon(stream, 48, 48);
            Icon = logo;
            AutoScaleMode = AutoScaleMode.Dpi;
            BackColor = Color.FromArgb(17, 24, 31);
            StartPosition = FormStartPosition.CenterScreen;
            var area = Screen.FromPoint(Cursor.Position).WorkingArea;
            MinimumSize = new Size(Math.Min(area.Width, 760), Math.Min(area.Height, 520));
            Size = new Size(Math.Min(area.Width, 1550), Math.Min(area.Height, 965));
            if (area.Width <= 1600 || area.Height <= 980) WindowState = FormWindowState.Maximized;
            loading.Text = "QUADREX-QMS\r\n\r\nОткрываем симулятор…";
            loading.ForeColor = Color.FromArgb(221, 230, 238);
            loading.Font = new Font("Segoe UI", 13f, FontStyle.Regular);
            loading.Dock = DockStyle.Fill;
            loading.TextAlign = ContentAlignment.MiddleCenter;
            view.Dock = DockStyle.Fill;
            view.DefaultBackgroundColor = BackColor;
            Controls.Add(view);
            Controls.Add(loading);
            loading.BringToFront();
            Shown += Start;
        }

        private static Stream Resource(string name) {
            return typeof(Program).Assembly.GetManifestResourceStream(name)
                ?? throw new InvalidDataException(name);
        }

        private async void Start(object sender, EventArgs args) {
            try {
                var architecture = RuntimeInformation.ProcessArchitecture.ToString().ToLowerInvariant();
                CoreWebView2Environment.SetLoaderDllFolderPath(Path.Combine(Program.Library, architecture));
                var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    Program.Name, "WebView2");
                environment = await CoreWebView2Environment.CreateAsync(null, profile);
                if (closing) return;
                await view.EnsureCoreWebView2Async(environment);
                if (closing) return;
                var core = view.CoreWebView2;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.IsWebMessageEnabled = false;
                core.Settings.IsSwipeNavigationEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.NewWindowRequested += (_, e) => e.Handled = true;
                // WebView2 группирует последовательные экспорты. Каждый файл всё равно
                // требует явного выбора пути через «Сохранить как» в OnDownload.
                core.PermissionRequested += (_, e) => {
                    e.SavesInProfile = false;
                    bool localExport = e.PermissionKind == CoreWebView2PermissionKind.MultipleAutomaticDownloads
                        && (e.Uri == Origin || e.Uri + "/" == Origin);
                    e.State = localExport ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
                };
                core.NavigationStarting += (_, e) => e.Cancel = !LocalPage(e.Uri);
                core.FrameNavigationStarting += (_, e) => e.Cancel = true;
                core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
                core.WebResourceRequested += Serve;
                core.NavigationCompleted += OnLoaded;
                core.ProcessFailed += OnWebProcessFailed;
                core.DownloadStarting += OnDownload;
                core.Navigate(Origin);
            } catch (WebView2RuntimeNotFoundException) {
                Error("Для запуска нужен Microsoft Edge WebView2 Runtime. Установите его и снова откройте QUADREX-QMS.\r\n\r\nПерейти на страницу загрузки Microsoft?", true);
            } catch (Exception) {
                Error("Не удалось запустить окно программы. Проверьте наличие Microsoft Edge WebView2 Runtime и доступ к папке данных пользователя.");
            }
        }

        private static bool LocalPage(string uri) {
            return uri == Origin || uri.StartsWith(Origin + "#", StringComparison.Ordinal);
        }

        // Виртуальный адрес нужен для постоянного localStorage. Все ресурсы уже в EXE.
        private void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs e) {
            string uri = e.Request.Uri;
            if (uri.StartsWith("data:", StringComparison.OrdinalIgnoreCase) ||
                uri.StartsWith("blob:" + Origin, StringComparison.OrdinalIgnoreCase)) return;
            if (e.Request.Method == "GET" && LocalPage(uri)) {
                e.Response = environment.CreateWebResourceResponse(Resource("Quadrex.Model"), 200, "OK",
                    "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\n" +
                    "X-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; " +
                    "script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; " +
                    "connect-src data: blob:; worker-src blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
            } else {
                e.Response = environment.CreateWebResourceResponse(null, 404, "Not Found", "Cache-Control: no-store");
            }
        }

        private void OnLoaded(object sender, CoreWebView2NavigationCompletedEventArgs e) {
            if (closing || ready) return;
            if (!e.IsSuccess) {
                Error("Не удалось открыть встроенную модель. Перезапустите QUADREX-QMS.");
                return;
            }
            ready = true;
            loading.Visible = false;
            view.Focus();
        }

        private void OnWebProcessFailed(object sender, CoreWebView2ProcessFailedEventArgs e) {
            if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                Error("Окно модели неожиданно закрылось. Запустите QUADREX-QMS ещё раз.");
        }

        private void Error(string message, bool runtime = false) {
            if (failed || closing || IsDisposed) return;
            failed = true;
            BeginInvoke((Action)(() => {
                if (closing) return;
                var answer = MessageBox.Show(this, message, Program.Name,
                    runtime ? MessageBoxButtons.YesNo : MessageBoxButtons.OK, MessageBoxIcon.Warning);
                if (runtime && answer == DialogResult.Yes) {
                    try { Process.Start(new ProcessStartInfo(RuntimeSite) { UseShellExecute = true }); }
                    catch (Exception) { MessageBox.Show(this, RuntimeSite, Program.Name); }
                }
                Close();
            }));
        }

        // Стандартное «Сохранить как» вместо панели загрузок браузера. Диалог открываем
        // после возврата из события WebView2, чтобы не запускать вложенный цикл сообщений.
        private static string ChooseTarget(IWin32Window owner, string fileName) {
            string ext = Path.GetExtension(fileName).ToLowerInvariant();
            string description = ext switch {
                ".xlsx" => "Книга Excel", ".png" => "Изображение PNG",
                ".json" => "Данные JSON", ".html" => "Документ HTML",
                ".csv" => "Таблица CSV", ".txt" => "Текстовый файл",
                _ => null
            };
            if (description == null) return null;
            using (var dialog = new SaveFileDialog {
                Title = "Сохранить результат", FileName = fileName,
                DefaultExt = ext.Substring(1), Filter = description + " (*" + ext + ")|*" + ext,
                AddExtension = true, RestoreDirectory = true, OverwritePrompt = true
            }) {
                if (dialog.ShowDialog(owner) != DialogResult.OK) return null;
                if (!string.Equals(ext, Path.GetExtension(dialog.FileName), StringComparison.OrdinalIgnoreCase)) {
                    MessageBox.Show(owner, "Сохраните файл с расширением " + ext + ".", Program.Name);
                    return null;
                }
                return dialog.FileName;
            }
        }

        private void OnDownload(object sender, CoreWebView2DownloadStartingEventArgs e) {
            e.Handled = true;
            if (closing || !LocalPage(view.CoreWebView2.Source)) {
                e.Cancel = true;
                return;
            }
            var pending = e.GetDeferral();
            BeginInvoke((Action)(() => {
                try {
                    string destination = closing ? null : ChooseTarget(this, Path.GetFileName(e.ResultFilePath));
                    if (destination == null) {
                        e.Cancel = true;
                        return;
                    }
                    e.ResultFilePath = destination;
                    e.DownloadOperation.StateChanged += OnDownloadChanged;
                } catch (Exception) {
                    e.Cancel = true;
                    if (!closing) MessageBox.Show(this, "Не удалось сохранить файл. Проверьте имя и папку назначения.", Program.Name);
                } finally {
                    pending.Complete();
                }
            }));
        }

        private void OnDownloadChanged(object sender, object args) {
            if (closing || !(sender is CoreWebView2DownloadOperation job)) return;
            if (job.State == CoreWebView2DownloadState.InProgress) return;
            job.StateChanged -= OnDownloadChanged;
            if (job.State == CoreWebView2DownloadState.Interrupted)
                BeginInvoke((Action)(() => {
                    if (!closing) MessageBox.Show(this, "Сохранить файл не удалось. Проверьте свободное место и доступ к папке.", Program.Name);
                }));
        }

        protected override void OnFormClosing(FormClosingEventArgs e) {
            base.OnFormClosing(e);
            closing = !e.Cancel;
        }

        protected override void Dispose(bool disposing) {
            if (disposing && !IsDisposed) {
                closing = true;
                view.Dispose();
                logo?.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
