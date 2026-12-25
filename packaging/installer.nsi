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
!define MUI_WELCOMEPAGE_TEXT "Мастер установит симулятор Quadrex.html и научный отчёт Quadrex.pdf.$\r$\n$\r$\nДля работы с моделью нужен браузер с поддержкой WebGL. Интернет для запуска не требуется.$\r$\n$\r$\nЕсли программа уже установлена, выберите для новой версии другую пустую папку."
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckDirectory
!define MUI_DIRECTORYPAGE_TEXT_TOP "Выберите пустую или новую папку. Существующие файлы сохранятся без изменений."
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TEXT "Откройте Quadrex.html в браузере. Отчёт лежит в той же папке.$\r$\n$\r$\nЕсли вы создадите ярлык, мастер сохранит рядом с программой его значок quadrex.ico.$\r$\n$\r$\nЧтобы удалить эту переносимую копию, удалите её папку и созданный ярлык."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!define MUI_FINISHPAGE_RUN_TEXT "Создать ярлык на рабочем столе"
!define MUI_FINISHPAGE_RUN_FUNCTION AddShortcut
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
  File "${RELEASE}\Quadrex\Quadrex.html"
  File "${RELEASE}\Quadrex\Quadrex.pdf"
  IfErrors 0 +3
    SetErrorLevel 4
    Abort "Не удалось распаковать комплект."
SectionEnd

Function AddShortcut
  SetShellVarContext current
  IfFileExists "$DESKTOP\QUADREX-QMS.lnk" 0 create
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Ярлык QUADREX-QMS уже есть на рабочем столе.$\r$\nЗаменить его ярлыком для этой копии программы?" /SD IDNO IDNO finish
  create:
    ; Значок нужен только при создании ярлыка. Он останется доступен после удаления установщика.
    ClearErrors
    SetOutPath "$INSTDIR"
    IfErrors failed
    IfFileExists "$INSTDIR\quadrex.ico" failed
    SetOverwrite off
    File /oname=quadrex.ico "${QX_ICON}"
    IfErrors failed
    CreateShortCut "$DESKTOP\QUADREX-QMS.lnk" "$INSTDIR\Quadrex.html" "" "$INSTDIR\quadrex.ico" 0 SW_SHOWNORMAL "" "QUADREX-QMS — виртуальный масс-спектрометр"
    IfErrors failed
    ; Обновляем только этот ярлык, в том числе при замене старого значка браузера.
    System::Call 'shell32::SHChangeNotify(i 0x00002000, i 0x0005, w "$DESKTOP\QUADREX-QMS.lnk", p 0)'
    Goto finish
  failed:
    MessageBox MB_OK|MB_ICONEXCLAMATION "Не удалось создать ярлык. Для запуска откройте Quadrex.html в папке программы." /SD IDOK
  finish:
FunctionEnd
