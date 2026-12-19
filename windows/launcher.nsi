Unicode true
Name "Manutenção SMS Cambé"
OutFile "build/ManutencaoSMSCambe.exe"
Icon "manutencao-sms-cambe.ico"
SilentInstall silent
RequestExecutionLevel user
AutoCloseWindow true
ShowInstDetails nevershow

!define APP_URL "https://solicita-o-de-manuten-o-pr-os-sms-c.vercel.app/"

Section "Launch"
  ; Check for optional deep-link / URL argument
  StrCpy $1 "${APP_URL}"

  ; Prefer Microsoft Edge in standalone app window mode (preinstalled on Windows 10/11)
  IfFileExists "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe" 0 +3
    Exec '"$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe" --app=$1'
    Quit
  IfFileExists "$PROGRAMFILES\Microsoft\Edge\Application\msedge.exe" 0 +3
    Exec '"$PROGRAMFILES\Microsoft\Edge\Application\msedge.exe" --app=$1'
    Quit

  ; Fallback to Google Chrome in standalone app window mode
  IfFileExists "$PROGRAMFILES64\Google\Chrome\Application\chrome.exe" 0 +3
    Exec '"$PROGRAMFILES64\Google\Chrome\Application\chrome.exe" --app=$1'
    Quit
  IfFileExists "$PROGRAMFILES\Google\Chrome\Application\chrome.exe" 0 +3
    Exec '"$PROGRAMFILES\Google\Chrome\Application\chrome.exe" --app=$1'
    Quit
  IfFileExists "$LOCALAPPDATA\Google\Chrome\Application\chrome.exe" 0 +3
    Exec '"$LOCALAPPDATA\Google\Chrome\Application\chrome.exe" --app=$1'
    Quit

  ; Final fallback: open in the system default browser
  ExecShell "open" "$1"
SectionEnd
