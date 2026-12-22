; The Windows installer. Build it with build.ps1, which gathers the files.
; Installs for one user, without administrator rights. Useful switches:
;   /VERYSILENT /SUPPRESSMSGBOXES   no windows and no questions. Exit code 7: Desk Bot is already installed in another folder,
;                                   or could not be stopped. Exit code 20: installed, but it did not start.
;   /TASKS=""                       without the "Let my phone connect" step
;   /DIR="C:\folder"                another folder
;   /TEST                           only copies the files: no auto-start, no icon, no firewall step, no entry in Installed apps
[Setup]
AppId={{6E2B1C0A-6C0F-4B7E-9C55-0D35B0747470}
AppName=Desk Bot
AppVersion={#Version}
AppVerName=Desk Bot {#Version}
AppPublisher=Desk Bot contributors
AppPublisherURL=https://github.com/chyk2468/desk-bot
AppSupportURL=https://github.com/chyk2468/desk-bot/issues
AppUpdatesURL=https://github.com/chyk2468/desk-bot/releases/latest
VersionInfoVersion={#Version}
DefaultDirName={code:TargetDir}
UsePreviousAppDir=no
DisableDirPage=yes
DisableProgramGroupPage=yes
DirExistsWarning=no
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
CloseApplications=no
SetupMutex=DeskBotSetup
CreateUninstallRegKey=not IsTest
UninstallDisplayIcon={app}\visit\icon.ico
SetupIconFile={#Stage}\visit\icon.ico
WizardStyle=modern
Compression=lzma2/ultra64
SolidCompression=yes
OutputBaseFilename=Desk-Bot-Setup

[Tasks]
Name: phone; Description: "Let my phone connect. Windows asks for permission once; it then lets devices on the same network reach Desk Bot, and no other program."; Check: PhoneStepNeeded

[Files]
Source: "{#Stage}\autostart.ps1"; Flags: dontcopy
; No ignoreversion here: the same Node.js is not written again.
Source: "{#Stage}\runtime\*"; DestDir: "{app}\runtime"
Source: "{#Stage}\*"; DestDir: "{app}"; Excludes: "\runtime"; Flags: ignoreversion recursesubdirs

[Run]
Filename: "{code:IconFile}"; Description: "Open Desk Bot. It shows how to connect your phone."; Flags: postinstall shellexec nowait skipifsilent skipifdoesntexist; Check: not IsTest

[Code]
const
  UninstallKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{6E2B1C0A-6C0F-4B7E-9C55-0D35B0747470}_is1';
  RulesKey = 'SYSTEM\CurrentControlSet\Services\SharedAccess\Parameters\FirewallPolicy\FirewallRules';
  RuleName = 'Desk Bot (phone)';
var
  Target: String;
  Stopped, Done, StartFailed, DeleteData: Boolean;

function IsTest: Boolean;
var I: Integer;
begin
  Result := False;
  for I := 1 to ParamCount do if CompareText(ParamStr(I), '/TEST') = 0 then Result := True;
end;

function Same(A, B: String): Boolean;
begin
  Result := CompareText(RemoveBackslashUnlessRoot(A), RemoveBackslashUnlessRoot(B)) = 0;
end;

function PowerShell: String;
begin
  Result := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
end;

function RunScript(Script, Args: String): Boolean;
var Code: Integer;
begin
  Result := ExecAndLogOutput(PowerShell, '-NoProfile -ExecutionPolicy Bypass -File "' + Script + '" ' + Args, '', SW_HIDE, ewWaitUntilTerminated, Code, nil) and (Code = 0);
  if not Result then Log(Format('%s failed (%d)', [Script, Code]));
end;

{ The folder that starts with Windows today, or '' when there is none or its files are gone. }
function RunningFolder: String;
var Service, Shell: Variant; Link: String;
begin
  Result := '';
  try
    Service := CreateOleObject('Schedule.Service'); Service.Connect;
    Result := Service.GetFolder('\').GetTask('Desk Bot').Definition.Actions.Item(1).WorkingDirectory;
  except
    Log('No scheduled task: ' + GetExceptionMessage);
  end;
  Link := ExpandConstant('{userstartup}\Desk Bot.lnk');
  if (Result = '') and FileExists(Link) then try
    Shell := CreateOleObject('WScript.Shell'); Result := Shell.CreateShortcut(Link).WorkingDirectory;
  except
    Log('Startup shortcut: ' + GetExceptionMessage);
  end;
  if (Result <> '') and not FileExists(AddBackslash(Result) + 'server.js') then Result := '';
end;

function IsGitCopy(Folder: String): Boolean;
begin
  Result := DirExists(AddBackslash(Folder) + '.git') or FileExists(AddBackslash(Folder) + '.git');
end;

function TargetDir(Param: String): String;
begin
  Result := Target;
end;

function InitializeSetup: Boolean;
var Other: String;
begin
  Result := True;
  Target := ExpandConstant('{param:DIR|}');
  if (Target = '') and not RegQueryStringValue(HKCU, UninstallKey, 'Inno Setup: App Path', Target) then Target := ExpandConstant('{localappdata}\Programs\Desk Bot');
  if IsTest or WizardSilent then Exit; { PrepareToInstall checks the folder again, without questions }
  Other := RunningFolder;
  if (Other = '') or Same(Other, Target) then Exit;
  if IsGitCopy(Other) then begin
    MsgBox('Desk Bot already runs from this folder:' + #13#10#13#10 + Other + #13#10#13#10 + 'It is a git copy, so update it with "git pull". To use this installer instead, first run "autostart.ps1 -Remove" in that folder.' + #13#10#13#10 + 'Nothing was changed.', mbInformation, MB_OK);
    Result := False;
  end else if MsgBox('Desk Bot is already installed in this folder:' + #13#10#13#10 + Other + #13#10#13#10 + 'Update it there? Your to-dos and settings stay.' + #13#10 + 'Choose No to cancel. Nothing is changed then.', mbConfirmation, MB_YESNO) = IDYES then Target := Other
  else Result := False;
end;

procedure InitializeWizard;
begin
  WizardForm.DirEdit.Text := Target;
end;

{ Windows lets everyone read its firewall rules. }
function RuleExists(Folder, Action, Name: String): Boolean;
var Names: TArrayOfString; I: Integer; V, App: String;
begin
  Result := False; App := '|app=' + Lowercase(AddBackslash(Folder) + 'runtime\node.exe') + '|';
  if not RegGetValueNames(HKLM64, RulesKey, Names) then Exit;
  for I := 0 to GetArrayLength(Names) - 1 do
    if RegQueryStringValue(HKLM64, RulesKey, Names[I], V) then begin
      V := Lowercase(V);
      if (Pos(App, V) > 0) and (Pos('|action=' + Action + '|', V) > 0) and ((Name = '') or (Pos('|name=' + Lowercase(Name) + '|', V) > 0)) then begin Result := True; Exit; end;
    end;
end;

function PhoneStepNeeded: Boolean;
begin
  Result := not IsTest and (RuleExists(WizardDirValue, 'block', '') or not RuleExists(WizardDirValue, 'allow', RuleName));
end;

{ One elevated command, written out here so that no file another program could change is run as administrator. }
function Firewall(Add: Boolean): Boolean;
var Code, I: Integer; Exe, Quotes, Q, Cmd: String;
begin
  Exe := ExpandConstant('{app}\runtime\node.exe'); Quotes := #39#$2018#$2019#$201A#$201B; { PowerShell takes all of these as quotes }
  for I := 1 to Length(Quotes) do begin Q := Copy(Quotes, I, 1); StringChangeEx(Exe, Q, Q + Q, True); end;
  Cmd := '$ErrorActionPreference=''Stop''; $p=''' + Exe + '''; Get-NetFirewallApplicationFilter -Program $p -ErrorAction SilentlyContinue | Get-NetFirewallRule | Where-Object { $_.Direction -eq ''Inbound'' -and ($_.Action -eq ''Block'' -or $_.DisplayName -eq ''' + RuleName + ''') } | Remove-NetFirewallRule;';
  if Add then Cmd := Cmd + ' New-NetFirewallRule -DisplayName ''' + RuleName + ''' -Direction Inbound -Action Allow -Program $p -Protocol TCP -RemoteAddress LocalSubnet -Profile Any -ErrorAction Stop | Out-Null';
  Result := ShellExec('runas', PowerShell, '-NoProfile -Command "' + Cmd + '"', '', SW_HIDE, ewWaitUntilTerminated, Code) and (Code = 0);
  if not Result then Log(Format('Firewall step declined or failed (%d)', [Code]));
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var Other, App: String;
begin
  Result := ''; App := RemoveBackslashUnlessRoot(WizardDirValue);
  Other := RunningFolder; Log('Runs today from: "' + Other + '"');
  if not IsTest then begin
    if (Other <> '') and (not Same(Other, App) or IsGitCopy(Other)) then begin
      Result := 'Desk Bot already runs from another folder: ' + Other + '. Nothing was changed.'; Exit;
    end;
  end;
  if FileExists(App + '\server.js') then begin
    Stopped := True;
    ExtractTemporaryFile('autostart.ps1');
    if not RunScript(ExpandConstant('{tmp}\autostart.ps1'), '-Stop -Dir "' + App + '"') then Result := 'Desk Bot is still running and could not be stopped. Restart the laptop, then run this again.';
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var App: String;
begin
  if CurStep <> ssPostInstall then Exit;
  App := ExpandConstant('{app}');
  if not FileExists(App + '\data\config.json') and not FileExists(App + '\data\pin.json') then begin
    ForceDirectories(App + '\data'); SaveStringToFile(App + '\data\config.json', '{"network":"wifi"}', False);
  end;
  Done := True;
  if IsTest then Exit;
  { Before the first start, so Windows does not ask as well. A silent install never shows a prompt. }
  if WizardIsTaskSelected('phone') and (IsAdmin or not WizardSilent) then Firewall(True);
  StartFailed := not RunScript(App + '\autostart.ps1', '');
  RunScript(App + '\desktop-icon.ps1', '');
  if StartFailed then SuppressibleMsgBox('Desk Bot is installed, but it could not be started. Restart the laptop, then open Desk Bot from the Desktop.', mbError, MB_OK, IDOK);
end;

procedure DeinitializeSetup;
begin
  if Stopped and not Done then RunScript(ExpandConstant('{tmp}\autostart.ps1'), '-Resume -Dir "' + RemoveBackslashUnlessRoot(WizardDirValue) + '"');
end;

function GetCustomSetupExitCode: Integer;
begin
  Result := 0; if StartFailed then Result := 20;
end;

function IconFile(Param: String): String;
begin
  Result := ExpandConstant('{userdesktop}\Desk Bot.lnk');
  if not FileExists(Result) then Result := ExpandConstant('{userdesktop}\Desk Bot.url');
end;

function InitializeUninstall: Boolean;
begin
  Result := True;
  if not UninstallSilent and DirExists(ExpandConstant('{app}\data')) then
    DeleteData := MsgBox('Also delete your to-dos, settings, PIN and everything else Desk Bot saved?' + #13#10#13#10 + 'Choose No to keep them for later.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then begin
    { Both scripts touch only what belongs to this folder. }
    RunScript(ExpandConstant('{app}\autostart.ps1'), '-Remove');
    RunScript(ExpandConstant('{app}\desktop-icon.ps1'), '-Remove');
    if (IsAdmin or not UninstallSilent) and (RuleExists(ExpandConstant('{app}'), 'allow', RuleName) or RuleExists(ExpandConstant('{app}'), 'block', '')) then Firewall(False);
  end;
  if (CurUninstallStep = usPostUninstall) and DeleteData then begin
    DelTree(ExpandConstant('{app}\data'), True, True, True); RemoveDir(ExpandConstant('{app}'));
  end;
end;
