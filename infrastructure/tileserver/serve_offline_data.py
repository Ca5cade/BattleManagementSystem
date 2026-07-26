import os
import http.server
import socketserver
import argparse

class GzipRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        # Cesium quantized-mesh terrain tiles (.terrain) are typically pre-gzipped
        # but lack the .gz extension. We MUST send Content-Encoding: gzip.
        if self.path.endswith('.terrain'):
            self.send_header('Content-Encoding', 'gzip')
            self.send_header('Content-Type', 'application/octet-stream')
        super().end_headers()

    def do_GET(self):
        # Graceful handling for missing terrain layers to prevent UI errors
        if self.path.endswith('layer.json'):
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(b'{"layers":[{"name":"tunisia-terrain","tiles":["{z}/{x}/{y}.terrain"],"format":"quantized-mesh-1.0","version":"1.1.0"}]}')
            return
        
        super().do_GET()

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="Command Offline Tile Server")
    parser.add_argument('--port', type=int, default=8080, help='Port to serve on')
    parser.add_argument('--dir', type=str, default='./data', help='Directory containing satellite and terrain folders')
    args = parser.parse_args()

    serve_dir = os.path.abspath(args.dir)
    if not os.path.exists(serve_dir):
        os.makedirs(serve_dir)
        print(f"[!] Created empty data directory at {serve_dir}")
        print("[!] Please place your 'terrain' and 'satellite' folders inside this directory.")

    os.chdir(serve_dir)
    
    with socketserver.ThreadingTCPServer(("0.0.0.0", args.port), GzipRequestHandler) as httpd:
        print(f"[+] Command Offline Tile Server running on http://0.0.0.0:{args.port}")
        print(f"[+] Serving files from: {serve_dir}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n[-] Shutting down server.")
            httpd.shutdown()
