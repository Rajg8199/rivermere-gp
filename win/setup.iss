; The installer of Rivermere GP for Windows, for Inno Setup 6.7 or newer. win/build.ps1 calls it with the version.
#ifndef Version
  #define Version "1.0.0"
#endif
#define Game "Rivermere GP"
#define Built "bin\Release\net48"

[Setup]
; this number makes a newer version replace an older one: never change it
AppId={{C1AABA25-90ED-4156-BF34-88E7F6A91502}
AppName={#Game}
AppVersion={#Version}
AppVerName={#Game}
AppPublisher={#Game}
AppPublisherURL=https://rivermere-gp.vercel.app
VersionInfoVersion={#Version}
VersionInfoDescription={#Game}
; only for the person who installs it, so Windows never asks for an administrator
PrivilegesRequired=lowest
MinVersion=10.0
DefaultDirName={autopf}\{#Game}
; one press and it is there: no questions about folders and menus
DisableWelcomePage=no
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
ShowLanguageDialog=no
; the game holds this name while it runs, see App.cs
AppMutex=games.rivermere.gp
UninstallDisplayName={#Game}
UninstallDisplayIcon={app}\{#Game}.exe
OutputDir=..\dist
OutputBaseFilename=Rivermere-GP-Setup
Compression=lzma2/max
SolidCompression=yes
; dark, like the game
WizardStyle=modern dark windows11 hidebevels includetitlebar
; one picture for each size of screen: Setup would make a single one smaller by leaving out points
WizardImageFile=installer\side-*.png
WizardSmallImageFile=installer\mark-*.png
WizardImageBackColor=#07080a
WizardBackColor=#0d0f12
SetupIconFile=icon.ico

[Messages]
SetupWindowTitle=%1
WelcomeLabel1={#Game}
WelcomeLabel2=Five circuits, up to 19 rivals, and a garage where you build your own car.%n%nIt takes a few seconds, needs no administrator, and also works without the internet.
ClickNext=Press Install, and off you go.
WizardInstalling=On the way to the grid
InstallingLabel=This only takes a moment.
FinishedHeadingLabel=Ready to race
FinishedLabel=You will find the game in the start menu and on your desktop.%n%nF11 fills the whole screen.
FinishedLabelNoIcons=You will find the game in the start menu and on your desktop.%n%nF11 fills the whole screen.
ClickFinish=Have a good race.
ConfirmUninstall=Remove %1 from this computer?
UninstalledAll=%1 has been removed.

; nothing of an older version stays behind
[InstallDelete]
Type: filesandordirs; Name: "{app}\game"
Type: filesandordirs; Name: "{app}\runtimes"

[Files]
Source: "{#Built}\{#Game}.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Built}\{#Game}.exe.config"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Built}\Microsoft.Web.WebView2.Core.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Built}\Microsoft.Web.WebView2.WinForms.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Built}\runtimes\*"; DestDir: "{app}\runtimes"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#Built}\game\*"; DestDir: "{app}\game"; Flags: ignoreversion recursesubdirs
Source: "{#Built}\licences\*"; DestDir: "{app}\licences"; Flags: ignoreversion recursesubdirs
; Microsoft's own small installer for WebView2, only taken along when the computer does not have it
Source: "obj\MicrosoftEdgeWebview2Setup.exe"; DestDir: "{tmp}"; Flags: deleteafterinstall; Check: EngineIsMissing

[Icons]
Name: "{autoprograms}\{#Game}"; Filename: "{app}\{#Game}.exe"
Name: "{autodesktop}\{#Game}"; Filename: "{app}\{#Game}.exe"

[Run]
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "Getting WebView2 from Microsoft, which draws the game. This needs the internet once."; Check: EngineIsMissing
Filename: "{app}\{#Game}.exe"; Description: "Start {#Game}"; Flags: nowait postinstall skipifsilent

[Code]
const
  Engine = '\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function EngineIsMissing: Boolean;
var
  V: String;
begin
  // where Microsoft says it can be found: installed for everybody, or only for this person
  Result := True;
  if RegQueryStringValue(HKLM32, 'SOFTWARE' + Engine, 'pv', V) and (V <> '') and (V <> '0.0.0.0') then
    Result := False;
  if RegQueryStringValue(HKCU, 'Software' + Engine, 'pv', V) and (V <> '') and (V <> '0.0.0.0') then
    Result := False;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  // the first page is the only one before it starts, so its button says so
  if CurPageID = wpWelcome then
    WizardForm.NextButton.Caption := SetupMessage(msgButtonInstall)
  else if CurPageID = wpFinished then
    WizardForm.NextButton.Caption := SetupMessage(msgButtonFinish)
  else
    WizardForm.NextButton.Caption := SetupMessage(msgButtonNext);
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  // money, car and best laps stay, unless the player says otherwise. They are not in the folder of the program
  if (CurUninstallStep = usPostUninstall) and not UninstallSilent then
    if DirExists(ExpandConstant('{localappdata}\{#Game}')) then
      if MsgBox('Delete your saved game as well? Your money, your car and your best laps would be gone for good.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
        DelTree(ExpandConstant('{localappdata}\{#Game}'), True, True, True);
end;
