$rootDir = "C:\Users\joaki\.gemini\antigravity\scratch\proyecto-cohete-orbital"
$files = @(
    "index.html",
    "package.json",
    "README.md",
    "BITACORA_TECNICA.md",
    "servidor_local.ps1",
    "iniciar_simulador.bat",
    "servidor.py",
    "src\main.js",
    "src\simulation\stages.js",
    "src\simulation\rocketPhysics.js",
    "src\rendering\scene3D.js",
    "src\rendering\rocketModel.js",
    "src\ui\telemetryCharts.js",
    "src\ui\telemetryHUD.js",
    "src\ui\controls.js",
    "src\ui\vabBuilder.js",
    "src\ui\bitacoraModal.js",
    "src\assets\styles\main.css",
    "src\assets\models\etapa1_booster.gltf",
    "src\assets\models\etapa2_orbital.gltf",
    "src\assets\models\cohete_completo.gltf"
)

$allOk = $true
foreach ($rel in $files) {
    $full = Join-Path $rootDir $rel
    if (-not (Test-Path $full)) {
        Write-Host "FALTA: $rel" -ForegroundColor Red
        $allOk = $false
    } else {
        if ($rel.EndsWith(".gltf") -or $rel.EndsWith(".json")) {
            try {
                $content = Get-Content $full -Raw -Encoding UTF8
                $null = ConvertFrom-Json $content
                Write-Host "OK (JSON Valido): $rel" -ForegroundColor Green
            } catch {
                Write-Host "ERROR JSON: $rel - $($_.Exception.Message)" -ForegroundColor Red
                $allOk = $false
            }
        } else {
            Write-Host "OK: $rel" -ForegroundColor Green
        }
    }
}

if ($allOk) {
    Write-Host "`n>>> TODOS LOS ARCHIVOS Y MODELOS ESTAN VERIFICADOS Y LISTOS AL 100% <<<" -ForegroundColor Cyan
} else {
    Write-Host "`n>>> ALGUNOS ARCHIVOS TIENEN PROBLEMAS <<<" -ForegroundColor Yellow
}
