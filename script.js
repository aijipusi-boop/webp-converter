// === DOM要素 ===
const dropArea = document.getElementById('dropArea');
const fileInput = document.getElementById('fileInput');
const settingsSection = document.getElementById('settingsSection');
const resultsSection = document.getElementById('resultsSection');
const resultsList = document.getElementById('resultsList');
const qualitySlider = document.getElementById('qualitySlider');
const qualityValue = document.getElementById('qualityValue');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const outputFormatSetting = document.getElementById('outputFormatSetting');
const modeTabs = document.querySelectorAll('.mode-tab');

let currentMode = 'to-webp'; // 'to-webp' or 'from-webp'
let convertedFiles = []; // 変換済みファイルを保持

// === モード切替 ===
modeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        modeTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentMode = tab.dataset.mode;

        // WebPから変換する場合は出力形式選択を表示
        outputFormatSetting.style.display = currentMode === 'from-webp' ? 'block' : 'none';

        // ファイル入力のaccept属性を変更
        if (currentMode === 'to-webp') {
            fileInput.accept = 'image/jpeg,image/png,image/webp';
        } else {
            fileInput.accept = 'image/webp';
        }

        // 結果をクリア
        clearResults();
    });
});

// === 画質スライダー ===
qualitySlider.addEventListener('input', () => {
    qualityValue.textContent = qualitySlider.value;
});

// === ドラッグ&ドロップ ===
dropArea.addEventListener('click', () => fileInput.click());

dropArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropArea.classList.add('drag-over');
});

dropArea.addEventListener('dragleave', () => {
    dropArea.classList.remove('drag-over');
});

dropArea.addEventListener('drop', (e) => {
    e.preventDefault();
    dropArea.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    if (files.length > 0) {
        processFiles(files);
    }
});

// === ファイル選択 ===
fileInput.addEventListener('change', () => {
    const files = Array.from(fileInput.files);
    if (files.length > 0) {
        processFiles(files);
    }
    fileInput.value = ''; // リセット（同じファイルを再選択可能に）
});

// === ファイル処理 ===
async function processFiles(files) {
    // ドロップエリアを変換中の状態に変化させる
    dropArea.classList.add('processing');
    dropArea.querySelector('.drop-content').innerHTML = `
        <div class="drop-processing">
            <div class="spinner"></div>
            <p class="drop-processing-text">${files.length}件の画像を変換中...</p>
        </div>
    `;

    settingsSection.style.display = 'block';
    resultsSection.style.display = 'block';
    resultsList.innerHTML = '';

    convertedFiles = [];
    const quality = qualitySlider.value / 100;

    await new Promise(r => setTimeout(r, 50));

    const results = [];

    for (const file of files) {
        try {
            const result = await convertImage(file, quality);
            results.push(result);
            convertedFiles.push(result);
        } catch (err) {
            results.push({
                name: file.name,
                error: err.message || '変換に失敗しました'
            });
        }
    }

    renderResults(results);

    // ドロップエリアを完了状態にする
    dropArea.classList.remove('processing');
    dropArea.classList.add('done');
    dropArea.querySelector('.drop-content').innerHTML = `
        <div class="drop-done">
            <div class="drop-done-icon">&#10003;</div>
            <p class="drop-done-text">${convertedFiles.length}件の変換が完了しました</p>
            <p class="drop-done-sub">追加の画像をドロップ、または</p>
            <label class="file-select-btn">
                ファイルを選択
                <input type="file" id="fileInput2" multiple accept="${fileInput.accept}" hidden>
            </label>
        </div>
    `;
    // 新しいファイル入力にもイベントを設定
    document.getElementById('fileInput2').addEventListener('change', function() {
        const newFiles = Array.from(this.files);
        if (newFiles.length > 0) {
            resetDropArea();
            processFiles(newFiles);
        }
    });

    // 結果まで自動スクロール
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// === 画像変換 ===
function convertImage(file, quality) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const reader = new FileReader();

        reader.onload = (e) => {
            img.onload = () => {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = img.naturalWidth;
                    canvas.height = img.naturalHeight;

                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0);

                    let outputType, outputExt;

                    if (currentMode === 'to-webp') {
                        outputType = 'image/webp';
                        outputExt = '.webp';
                    } else {
                        const format = document.querySelector('input[name="outputFormat"]:checked').value;
                        if (format === 'png') {
                            outputType = 'image/png';
                            outputExt = '.png';
                        } else {
                            outputType = 'image/jpeg';
                            outputExt = '.jpg';
                        }
                    }

                    canvas.toBlob((blob) => {
                        if (!blob) {
                            reject(new Error('変換に失敗しました'));
                            return;
                        }

                        const baseName = file.name.replace(/\.[^.]+$/, '');
                        const newName = baseName + outputExt;

                        resolve({
                            name: newName,
                            originalName: file.name,
                            originalSize: file.size,
                            convertedSize: blob.size,
                            blob: blob,
                            previewUrl: URL.createObjectURL(blob)
                        });
                    }, outputType, quality);

                } catch (err) {
                    reject(err);
                }
            };

            img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
            img.src = e.target.result;
        };

        reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました'));
        reader.readAsDataURL(file);
    });
}

// === 結果の描画 ===
function renderResults(results) {
    resultsList.innerHTML = '';

    results.forEach((result) => {
        const card = document.createElement('div');
        card.className = 'result-card';

        if (result.error) {
            card.innerHTML = `
                <div class="result-info">
                    <div class="result-name">${escapeHtml(result.name)}</div>
                    <div class="result-sizes" style="color: #c62828;">
                        エラー: ${escapeHtml(result.error)}
                    </div>
                </div>
            `;
        } else {
            const originalKB = (result.originalSize / 1024).toFixed(1);
            const convertedKB = (result.convertedSize / 1024).toFixed(1);
            const savingPercent = ((1 - result.convertedSize / result.originalSize) * 100).toFixed(1);
            const savingNum = parseFloat(savingPercent);

            let savingClass, savingText;
            if (savingNum > 0) {
                savingClass = 'good';
                savingText = `${savingPercent}% 削減`;
            } else if (savingNum === 0) {
                savingClass = 'neutral';
                savingText = '変化なし';
            } else {
                savingClass = 'bad';
                savingText = `${Math.abs(savingNum).toFixed(1)}% 増加`;
            }

            card.innerHTML = `
                <img class="result-preview" src="${result.previewUrl}" alt="${escapeHtml(result.name)}">
                <div class="result-info">
                    <div class="result-name">${escapeHtml(result.name)}</div>
                    <div class="result-sizes">
                        ${originalKB} KB → ${convertedKB} KB
                    </div>
                    <span class="result-saving ${savingClass}">${savingText}</span>
                </div>
                <button class="result-download-btn" onclick="downloadFile('${encodeURIComponent(result.name)}')">
                    ダウンロード
                </button>
            `;
        }

        resultsList.appendChild(card);
    });
}

// === ファイルダウンロード ===
function downloadFile(encodedName) {
    const name = decodeURIComponent(encodedName);
    const file = convertedFiles.find(f => f.name === name);
    if (!file) return;

    const a = document.createElement('a');
    a.href = file.previewUrl;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// === 一括ダウンロード ===
downloadAllBtn.addEventListener('click', () => {
    convertedFiles.forEach((file, index) => {
        setTimeout(() => {
            downloadFile(encodeURIComponent(file.name));
        }, index * 300); // 少し間隔を空ける
    });
});

// === 結果クリア ===
function clearResults() {
    // blobURLを解放
    convertedFiles.forEach(f => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    });
    convertedFiles = [];
    resultsList.innerHTML = '';
    resultsSection.style.display = 'none';
}

// === ドロップエリアをリセット ===
function resetDropArea() {
    dropArea.classList.remove('processing', 'done');
    dropArea.querySelector('.drop-content').innerHTML = `
        <div class="drop-icon">&#128444;</div>
        <p class="drop-text">ここに画像をドラッグ＆ドロップ</p>
        <p class="drop-sub">または</p>
        <label class="file-select-btn">
            ファイルを選択
            <input type="file" id="fileInput" multiple accept="${fileInput.accept}" hidden>
        </label>
        <p class="drop-hint">JPEG, PNG, WebP に対応 ・ 複数ファイル可</p>
    `;
    document.getElementById('fileInput').addEventListener('change', function() {
        const files = Array.from(this.files);
        if (files.length > 0) processFiles(files);
        this.value = '';
    });
}

// === HTMLエスケープ ===
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}
