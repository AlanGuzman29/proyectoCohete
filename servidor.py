import http.server
import os
import webbrowser

PORT = int(os.environ.get("COHETE_PORT", "8080"))
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.gltf': 'model/gltf+json',
    '.glb': 'model/gltf-binary',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.pdf': 'application/pdf',
    '.txt': 'text/plain; charset=utf-8',
}


class ThreadingServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 128


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()

    def guess_type(self, path):
        ext = os.path.splitext(path)[1].lower()
        if ext in MIME_TYPES:
            return MIME_TYPES[ext]
        return super().guess_type(path)


if __name__ == '__main__':
    try:
        with ThreadingServer(("127.0.0.1", PORT), Handler) as httpd:
            print("=" * 60)
            print(" Servidor Local del Simulador de Cohete Orbital (Equipo 9)")
            print(f" URL: http://127.0.0.1:{PORT}/")
            print("=" * 60)
            if not os.environ.get("COHETE_NO_BROWSER"):
                webbrowser.open(f"http://127.0.0.1:{PORT}/")
            try:
                httpd.serve_forever()
            except KeyboardInterrupt:
                print("\nServidor detenido.")
    except OSError as exc:
        print(f"Error al iniciar el servidor en 127.0.0.1:{PORT}: {exc}")
        raise SystemExit(1)
