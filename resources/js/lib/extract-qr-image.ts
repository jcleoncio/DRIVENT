import jsQR from 'jsqr';

export type ExtractedQrResult = {
    file: File;
    previewUrl: string;
    cropped: boolean;
};

function loadImage(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(img);
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Unable to load the selected image.'));
        };
        img.src = objectUrl;
    });
}

function canvasToPngFile(canvas: HTMLCanvasElement, fileName: string): Promise<File> {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    reject(new Error('Failed to export cropped QR image.'));
                    return;
                }
                resolve(new File([blob], fileName, { type: 'image/png' }));
            },
            'image/png',
            1,
        );
    });
}

/**
 * Automatically detects the QR matrix inside a GCash/BPI screenshot
 * and crops out surrounding backgrounds, logos, and text.
 */
export async function extractQrCodeFromImage(
    file: File,
    outputName = 'qr-code.png',
): Promise<ExtractedQrResult> {
    const img = await loadImage(file);
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = img.naturalWidth;
    sourceCanvas.height = img.naturalHeight;

    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) {
        return {
            file,
            previewUrl: URL.createObjectURL(file),
            cropped: false,
        };
    }

    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(
        0,
        0,
        sourceCanvas.width,
        sourceCanvas.height,
    );
    const detected = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
    });

    if (!detected) {
        return {
            file,
            previewUrl: URL.createObjectURL(file),
            cropped: false,
        };
    }

    const {
        topLeftCorner,
        topRightCorner,
        bottomLeftCorner,
        bottomRightCorner,
    } = detected.location;

    const xs = [
        topLeftCorner.x,
        topRightCorner.x,
        bottomLeftCorner.x,
        bottomRightCorner.x,
    ];
    const ys = [
        topLeftCorner.y,
        topRightCorner.y,
        bottomLeftCorner.y,
        bottomRightCorner.y,
    ];

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const qrWidth = maxX - minX;
    const qrHeight = maxY - minY;
    const qrSize = Math.max(qrWidth, qrHeight);
    const pad = Math.round(qrSize * 0.06);

    const cropX = Math.max(0, Math.floor(minX - pad));
    const cropY = Math.max(0, Math.floor(minY - pad));
    const cropW = Math.min(
        sourceCanvas.width - cropX,
        Math.ceil(qrSize + pad * 2),
    );
    const cropH = Math.min(
        sourceCanvas.height - cropY,
        Math.ceil(qrSize + pad * 2),
    );

    const targetSize = 512;
    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = targetSize;
    outputCanvas.height = targetSize;

    const outCtx = outputCanvas.getContext('2d');
    if (!outCtx) {
        return {
            file,
            previewUrl: URL.createObjectURL(file),
            cropped: false,
        };
    }

    outCtx.fillStyle = '#ffffff';
    outCtx.fillRect(0, 0, targetSize, targetSize);
    outCtx.drawImage(
        sourceCanvas,
        cropX,
        cropY,
        cropW,
        cropH,
        0,
        0,
        targetSize,
        targetSize,
    );

    const croppedFile = await canvasToPngFile(outputCanvas, outputName);

    return {
        file: croppedFile,
        previewUrl: outputCanvas.toDataURL('image/png'),
        cropped: true,
    };
}
