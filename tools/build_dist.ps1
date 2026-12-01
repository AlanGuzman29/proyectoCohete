$rootDir = "C:\Users\joaki\.gemini\antigravity\scratch\proyecto-cohete-orbital"
$distDir = Join-Path $rootDir "dist"

Write-Host "Construyendo carpeta de distribucion /dist..."
if (Test-Path $distDir) {
    Remove-Item -Recurse -Force $distDir
}
New-Item -ItemType Directory -Path $distDir | Out-Null

Copy-Item (Join-Path $rootDir "index.html") (Join-Path $distDir "index.html")
Copy-Item -Recurse (Join-Path $rootDir "src") (Join-Path $distDir "src")

Write-Host "Carpeta /dist generada exitosamente."
