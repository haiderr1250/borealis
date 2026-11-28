Option Explicit
Dim fso, sh, here, root, node, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
here = fso.GetParentFolderName(WScript.ScriptFullName)
root = fso.GetParentFolderName(here)
node = root & "\.tools\node\node.exe"
If Not fso.FileExists(node) Then
  node = sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe"
End If
If Not fso.FileExists(node) Then
  node = "node.exe"
End If
cmd = """" & node & """ """ & here & "\src\run.js"""
sh.CurrentDirectory = here
sh.Run cmd, 0, False
