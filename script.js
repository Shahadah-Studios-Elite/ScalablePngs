document.addEventListener("DOMContentLoaded", () => {
    // State
    let currentMode = "to-svg"; // 'to-svg' or 'from-svg'
    let uploadedFile = null;
    let uploadedDataUrl = null;
    let downloadBlobUrl = null;
    let downloadFileName = "converted-file";

    // DOM Elements
    const tabBtns = document.querySelectorAll(".tab-btn");
    const dropZone = document.getElementById("drop-zone");
    const fileInput = document.getElementById("file-input");
    const dropText = document.getElementById("drop-text");
    const dropHint = document.getElementById("drop-hint");

    const controlsPanel = document.getElementById("controls-panel");
    const rasterControls = document.getElementById("raster-to-svg-controls");
    const svgControls = document.getElementById("svg-to-raster-controls");

    const colorInput = document.getElementById("color-count");
    const colorVal = document.getElementById("color-val");
    const blurInput = document.getElementById("blur-radius");
    const blurVal = document.getElementById("blur-val");

    const formatSelect = document.getElementById("output-format");
    const scaleInput = document.getElementById("scale-factor");
    const scaleVal = document.getElementById("scale-val");

    const convertBtn = document.getElementById("convert-btn");
    const loader = document.getElementById("loader");
    const resultPanel = document.getElementById("result-panel");
    const originalPreview = document.getElementById("original-preview");
    const outputPreview = document.getElementById("output-preview");
    const originalMeta = document.getElementById("original-meta");
    const outputMeta = document.getElementById("output-meta");
    const downloadBtn = document.getElementById("download-btn");
    const resetBtn = document.getElementById("reset-btn");

    // Range Slider Live Labels
    colorInput.addEventListener("input", () => colorVal.textContent = colorInput.value);
    blurInput.addEventListener("input", () => blurVal.textContent = blurInput.value);
    scaleInput.addEventListener("input", () => scaleVal.textContent = `${scaleInput.value}x`);

    // Tab Switching
    tabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            tabBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            currentMode = btn.dataset.mode;
            resetUI();

            if (currentMode === "to-svg") {
                fileInput.accept = "image/png, image/jpeg";
                dropText.innerHTML = 'Drag & drop a <strong>PNG or JPG</strong> here, or <span class="browse-link">browse</span>';
                dropHint.textContent = "Best results with logos, icons, and flat illustrations";
                rasterControls.classList.remove("hidden");
                svgControls.classList.add("hidden");
            } else {
                fileInput.accept = "image/svg+xml";
                dropText.innerHTML = 'Drag & drop an <strong>SVG</strong> file here, or <span class="browse-link">browse</span>';
                dropHint.textContent = "Export crisp high-resolution PNGs or JPGs at custom scales";
                rasterControls.classList.add("hidden");
                svgControls.classList.remove("hidden");
            }
        });
    });

    // File Upload Handling
    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("dragover");
    });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragover");
        if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener("change", (e) => {
        if (e.target.files.length) handleFile(e.target.files[0]);
    });

    function handleFile(file) {
        if (currentMode === "to-svg" && !["image/png", "image/jpeg"].includes(file.type)) {
            alert("Please upload a valid PNG or JPG image.");
            return;
        }
        if (currentMode === "from-svg" && file.type !== "image/svg+xml" && !file.name.endsWith(".svg")) {
            alert("Please upload a valid SVG file.");
            return;
        }

        uploadedFile = file;
        const baseName = file.name.replace(/\.[^/.]+$/, "");
        downloadFileName = baseName;

        const reader = new FileReader();
        reader.onload = (e) => {
            uploadedDataUrl = e.target.result;
            controlsPanel.classList.remove("hidden");
            resultPanel.classList.add("hidden");
            dropText.innerHTML = `Selected: <strong>${file.name}</strong> (${formatBytes(file.size)})`;
        };
        reader.readAsDataURL(file);
    }

    // Conversion Execution
    convertBtn.addEventListener("click", () => {
        if (!uploadedDataUrl) return;

        controlsPanel.classList.add("hidden");
        loader.classList.remove("hidden");

        // Allow UI to render spinner before heavy JS processing
        setTimeout(() => {
            if (currentMode === "to-svg") {
                convertRasterToSvg();
            } else {
                convertSvgToRaster();
            }
        }, 50);
    });

    // 1. PNG/JPG -> SVG using ImageTracerJS
    function convertRasterToSvg() {
        const options = {
            numberofcolors: parseInt(colorInput.value, 10),
            blurradius: parseInt(blurInput.value, 10),
            ltres: 1,
            qtres: 1,
            pathomit: 8,
            viewbox: true
        };

        ImageTracer.imageToSVG(uploadedDataUrl, (svgString) => {
            loader.classList.add("hidden");
            resultPanel.classList.remove("hidden");
            controlsPanel.classList.remove("hidden");

            // Display Original
            originalPreview.innerHTML = `<img src="${uploadedDataUrl}" alt="Original">`;
            originalMeta.textContent = `${uploadedFile.type.split("/")[1].toUpperCase()} • ${formatBytes(uploadedFile.size)}`;

            // Display Output SVG
            outputPreview.innerHTML = svgString;
            const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
            outputMeta.textContent = `SVG Vector • ${formatBytes(svgBlob.size)}`;

            prepareDownload(svgBlob, `${downloadFileName}.svg`);
        }, options);
    }

    // 2. SVG -> PNG/JPG using HTML5 Canvas
    function convertSvgToRaster() {
        const format = formatSelect.value; // 'image/png' or 'image/jpeg'
        const scale = parseInt(scaleInput.value, 10);
        const ext = format === "image/png" ? "png" : "jpg";

        const img = new Image();
        img.onload = () => {
            const width = (img.naturalWidth || 500) * scale;
            const height = (img.naturalHeight || 500) * scale;

            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");

            // JPG doesn't support transparency, fill white background
            if (format === "image/jpeg") {
                ctx.fillStyle = "#FFFFFF";
                ctx.fillRect(0, 0, width, height);
            }

            ctx.drawImage(img, 0, 0, width, height);

            canvas.toBlob((blob) => {
                loader.classList.add("hidden");
                resultPanel.classList.remove("hidden");
                controlsPanel.classList.remove("hidden");

                // Display Original
                originalPreview.innerHTML = `<img src="${uploadedDataUrl}" alt="Original SVG">`;
                originalMeta.textContent = `SVG • ${formatBytes(uploadedFile.size)}`;

                // Display Output Raster
                const outUrl = URL.createObjectURL(blob);
                outputPreview.innerHTML = `<img src="${outUrl}" alt="Converted Raster">`;
                outputMeta.textContent = `${ext.toUpperCase()} (${width}×${height}px) • ${formatBytes(blob.size)}`;

                prepareDownload(blob, `${downloadFileName}.${ext}`);
            }, format, 0.92);
        };
        img.src = uploadedDataUrl;
    }

    // Download & Reset Helpers
    function prepareDownload(blob, filename) {
        if (downloadBlobUrl) URL.revokeObjectURL(downloadBlobUrl);
        downloadBlobUrl = URL.createObjectURL(blob);
        downloadBtn.onclick = () => {
            const a = document.createElement("a");
            a.href = downloadBlobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        };
    }

    resetBtn.addEventListener("click", resetUI);

    function resetUI() {
        uploadedFile = null;
        uploadedDataUrl = null;
        fileInput.value = "";
        controlsPanel.classList.add("hidden");
        resultPanel.classList.add("hidden");
        loader.classList.add("hidden");
        if (currentMode === "to-svg") {
            dropText.innerHTML = 'Drag & drop a <strong>PNG or JPG</strong> here, or <span class="browse-link">browse</span>';
        } else {
            dropText.innerHTML = 'Drag & drop an <strong>SVG</strong> file here, or <span class="browse-link">browse</span>';
        }
    }

    function formatBytes(bytes) {
        if (bytes === 0) return "0 Bytes";
        const k = 1024;
        const sizes = ["Bytes", "KB", "MB"];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
    }
});
