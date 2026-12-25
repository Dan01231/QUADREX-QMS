; Rebuild with the Unicode NSIS 3 compiler, /INPUTCHARSET UTF8.
Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!ifndef RELEASE
  !error "Specify /DRELEASE=<absolute staging directory>"
!endif
!ifndef VERSION
  !define VERSION "1.48.0"
!endif
Name "QUADREX-QMS ${VERSION}"
OutFile "${RELEASE}\Quadrex-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\QUADREX-QMS"
RequestExecutionLevel user
; Один и тот же выпуск не должен зависеть от времени копирования HTML и PDF.
SetDateSave off
SetCompressor /SOLID lzma
SetCompressorDictSize 16
BrandingText "QUADREX-QMS"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1049 "ProductName" "QUADREX-QMS"
VIAddVersionKey /LANG=1049 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1049 "FileDescription" "Установка учебной модели QUADREX-QMS"
VIAddVersionKey /LANG=1049 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1049 "LegalCopyright" "QUADREX-QMS — MIT"
ShowInstDetails show
!ifndef QX_ICON
  !define QX_ICON "..\desktop\quadrex.ico"
!endif
!define MUI_ICON "${QX_ICON}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Установка QUADREX-QMS"
!define MUI_WELCOMEPAGE_TEXT "Мастер установит приложение QUADREX-QMS и научный отчёт в PDF.$\r$\n$\r$\nДля работы нужен Microsoft Edge WebView2 Runtime. Модель и расчёты доступны без интернета.$\r$\n$\r$\nЕсли у вас уже есть другая копия, выберите для установки новую пустую папку."
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckDirectory
!define MUI_DIRECTORYPAGE_TEXT_TOP "Выберите пустую или новую папку. Существующие файлы сохранятся без изменений."
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TEXT "Запускайте QUADREX-QMS.exe или воспользуйтесь ярлыком. Рядом с программой находятся отчёт Quadrex.pdf и папка WebView2.$\r$\n$\r$\nДля удаления закройте программу и удалите её папку и ярлык."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!define MUI_FINISHPAGE_RUN_TEXT "Создать ярлык на рабочем столе"
!define MUI_FINISHPAGE_RUN_FUNCTION AddShortcut
!define MUI_FINISHPAGE_SHOWREADME
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Открыть QUADREX-QMS"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION StartQuadrex
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "Russian"

Function CheckDirectory
  StrLen $2 "$INSTDIR"
  ${If} $2 > 170
    MessageBox MB_OK|MB_ICONEXCLAMATION "Выберите более короткий путь." /SD IDOK
    SetErrorLevel 3
    Abort
  ${EndIf}
  FindFirst $0 $1 "$INSTDIR\*"
  loop:
  StrCmp $1 "" done
  StrCmp $1 "." next
  StrCmp $1 ".." next
  FindClose $0
  MessageBox MB_OK|MB_ICONEXCLAMATION "В папке уже есть файлы. Выберите новую или пустую папку." /SD IDOK
  SetErrorLevel 2
  Abort
  next:
  FindNext $0 $1
  Goto loop
  done:
  FindClose $0
  ClearErrors
  SetErrorLevel 0
FunctionEnd

Section "QUADREX-QMS"
  Call CheckDirectory
  SetOverwrite off
  SetOutPath "$INSTDIR"
  File "${RELEASE}\Windows\QUADREX-QMS.exe"
  File "${RELEASE}\Quadrex\Quadrex.pdf"
  SetOutPath "$INSTDIR\WebView2"
  File "${RELEASE}\Windows\WebView2\Microsoft.Web.WebView2.Core.dll"
  File "${RELEASE}\Windows\WebView2\Microsoft.Web.WebView2.WinForms.dll"
  File "${RELEASE}\Windows\WebView2\LICENSE.txt"
  File "${RELEASE}\Windows\WebView2\NOTICE.txt"
  SetOutPath "$INSTDIR\WebView2\x86"
  File "${RELEASE}\Windows\WebView2\x86\WebView2Loader.dll"
  SetOutPath "$INSTDIR\WebView2\x64"
  File "${RELEASE}\Windows\WebView2\x64\WebView2Loader.dll"
  SetOutPath "$INSTDIR\WebView2\arm64"
  File "${RELEASE}\Windows\WebView2\arm64\WebView2Loader.dll"
  SetOutPath "$INSTDIR"
  IfErrors 0 +3
    SetErrorLevel 4
    Abort "Не удалось распаковать комплект."
SectionEnd

Function AddShortcut
  SetShellVarContext current
  IfFileExists "$DESKTOP\QUADREX-QMS.lnk" 0 create
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Ярлык QUADREX-QMS уже есть на рабочем столе.$\r$\nЗаменить его ярлыком для этой копии программы?" /SD IDNO IDNO finish
  create:
    ClearErrors
    SetOutPath "$INSTDIR"
    CreateShortCut "$DESKTOP\QUADREX-QMS.lnk" "$INSTDIR\QUADREX-QMS.exe" "" "$INSTDIR\QUADREX-QMS.exe" 0 SW_SHOWNORMAL "" "QUADREX-QMS — виртуальный масс-спектрометр"
    IfErrors failed
    System::Call 'shell32::SHChangeNotify(i 0x00002000, i 0x0005, w "$DESKTOP\QUADREX-QMS.lnk", p 0)'
    Goto finish
  failed:
    MessageBox MB_OK|MB_ICONEXCLAMATION "Не удалось создать ярлык. Для запуска откройте QUADREX-QMS.exe в папке программы." /SD IDOK
  finish:
FunctionEnd

Function StartQuadrex
  ClearErrors
  SetOutPath "$INSTDIR"
  Exec '"$INSTDIR\QUADREX-QMS.exe"'
  IfErrors 0 +2
    MessageBox MB_OK|MB_ICONEXCLAMATION "Не удалось открыть приложение. Запустите QUADREX-QMS.exe в папке программы." /SD IDOK
FunctionEnd
