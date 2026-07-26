FROM python:3.11-slim

WORKDIR /app
# Install Reticulum (rnxcrypt handles cryptography for the mesh)
RUN pip install --no-cache-dir rns

COPY rns_gateway.py .

CMD ["python", "rns_gateway.py"]
