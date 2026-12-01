# Servidor web local nativo en PowerShell (.NET HttpListener)
# Permite servir el simulador con soporte completo de ES6 Modules y modelos glTF
# Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)

param(
    [int]$Port = 8080,
    [string]$RootFolder = "C:\Users\joaki\.gemini\antigravity\scratch\proyecto-cohete-orbital"
)

$listener = New-Object System.Net.HttpListener
$prefix = "http://127.0.0.1:$Port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
    Write-Host "=======================================================================" -ForegroundColor Cyan
    Write-Host " Servidor Web Local del Simulador de Cohete Orbital (Equipo 9)" -ForegroundColor Yellow
    Write-Host " URL de Acceso: $prefix" -ForegroundColor Green
    Write-Host " Carpeta Raiz: $RootFolder" -ForegroundColor Gray
    Write-Host " Presione Ctrl+C para detener el servidor" -ForegroundColor DarkGray
    Write-Host "=======================================================================" -ForegroundColor Cyan

    $mimeTypes = @{
        ".html" = "text/html; charset=utf-8"
        ".htm"  = "text/html; charset=utf-8"
        ".js"   = "application/javascript; charset=utf-8"
        ".mjs"  = "application/javascript; charset=utf-8"
        ".css"  = "text/css; charset=utf-8"
        ".gltf" = "model/gltf+json"
        ".glb"  = "model/gltf-binary"
        ".svg"  = "image/svg+xml"
        ".json" = "application/json; charset=utf-8"
        ".png"  = "image/png"
        ".jpg"  = "image/jpeg"
        ".ico"  = "image/x-icon"
    }

    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        $urlPath = $request.Url.LocalPath.TrimStart('/')
        if ([string]::IsNullOrWhiteSpace($urlPath)) {
            $urlPath = "index.html"
        }

        # Normalizar separadores
        $filePath = Join-Path $RootFolder ($urlPath.Replace('/', [System.IO.Path]::DirectorySeparatorChar))

        if (Test-Path $filePath -PathType Leaf) {
            $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
            $mime = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }

            $response.ContentType = $mime
            # Headers CORS para recursos locales
            $response.AddHeader("Access-Control-Allow-Origin", "*")
            $response.AddHeader("Cache-Control", "no-cache, no-store, must-revalidate")

            $bytes = [System.IO.File]::ReadAllBytes($filePath)
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
            $response.StatusCode = 200
        } else {
            $response.StatusCode = 404
            $errBytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $urlPath")
            $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
        }
        $response.Close()
    }
}
finally {
    $listener.Stop()
    $listener.Close()
}
