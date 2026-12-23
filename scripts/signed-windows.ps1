param([Parameter(Mandatory=$true)][ValidatePattern('^[a-fA-F0-9]{40}$')][string]$Thumbprint)
$ErrorActionPreference='Stop'
$cert=Get-Item "Cert:\CurrentUser\My\$Thumbprint"
if (!$cert.HasPrivateKey -or !$cert.Verify() -or $cert.EnhancedKeyUsageList.ObjectId -notcontains '1.3.6.1.5.5.7.3.3') {
    throw 'A trusted Windows code signing certificate with private key is required.'
}
$root=Split-Path $PSScriptRoot
Push-Location $root
try {
    $config=Join-Path $env:TEMP ("studio-sign-"+[guid]::NewGuid()+".json")
    @{bundle=@{windows=@{certificateThumbprint=$Thumbprint;digestAlgorithm='sha256';timestampUrl='http://timestamp.digicert.com';tsp=$true}}} | ConvertTo-Json -Depth 4 | Set-Content -Encoding ascii $config
    npm.cmd run tauri -- build --bundles nsis --config $config
    if($LASTEXITCODE){throw 'Signed build failed'}
    $version=(Get-Content package.json -Raw|ConvertFrom-Json).version
    foreach($file in @('src-tauri\target\release\video-agent-studio.exe',"src-tauri\target\release\bundle\nsis\Video Agent Studio_${version}_x64-setup.exe")){
        $sig=Get-AuthenticodeSignature -FilePath $file
        if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Thumbprint -ne $Thumbprint -or !$sig.TimeStamperCertificate){throw "Unverified signature: $file"}
        Get-FileHash $file
    }
} finally {
    if($config){Remove-Item $config -ErrorAction SilentlyContinue}
    Pop-Location
}
