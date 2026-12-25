# Windows PowerShell / PowerShell 7. No overwrite and no automatic app import.
param(
 [Parameter(Mandatory)][string]$Archive,
 [switch]$Seal,
 [string]$ExportPath
)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
function Write-PrivateCopy([string]$FileName, [byte[]]$Bytes) {
  $file=[IO.File]::Open($FileName,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
  try { $file.Write($Bytes,0,$Bytes.Length) } finally { $file.Dispose() }
}
if($Seal){
  $source=[IO.MemoryStream]::new()
  [Console]::OpenStandardInput().CopyTo($source)
  $inputBytes=$source.ToArray()
  $data=[Text.Encoding]::UTF8.GetString($inputBytes)|ConvertFrom-Json
  if($data.format -ne 'liuyao-study-backup' -or !$data.data.'liuyao.cases.v1'){throw 'Invalid input'}
  Write-PrivateCopy $Archive ([Security.Cryptography.ProtectedData]::Protect($inputBytes,$null,$scope))
}
$plain=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($Archive),$null,$scope)
if($Seal -and ![Linq.Enumerable]::SequenceEqual([byte[]]$inputBytes,[byte[]]$plain)){throw 'Round-trip failed'}
$obj=[Text.Encoding]::UTF8.GetString($plain)|ConvertFrom-Json
if($obj.format -ne 'liuyao-study-backup'){throw 'Invalid snapshot'}
if($ExportPath){
  if([IO.Path]::GetExtension($ExportPath) -ne '.json'){throw 'Select a new .json file'}
  Write-PrivateCopy $ExportPath $plain
}
Write-Output ('Verified cases = ' + @($obj.data.'liuyao.cases.v1'|ConvertFrom-Json).Count)
