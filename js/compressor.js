// 压缩工具事件初始化
function initCompressorEvents() {
  // 检查是否已经初始化过
  if (window.compressorEventsInitialized) {
    return;
  }

  const inputData = document.getElementById('input-data');
  const outputData = document.getElementById('output-data');
  const detectionResult = document.getElementById('detection-result');
  const compressorFileInput = document.getElementById('compressor-file-input');
  const compressionType = document.getElementById('compression-type');
  const compressorStatus = document.getElementById('compressor-status');

  

  // 标记已初始化
  window.compressorEventsInitialized = true;

  let originalSize = 0;
  let processedSize = 0;

  // 智能检测输入数据格式
  function detectDataFormat(data) {
    if (!data.trim()) return '空数据';
    
    try {
      JSON.parse(data);
      return '有效 JSON 数据';
    } catch (e) {
      try {
        const decompressed = LZString.decompressFromUTF16(data);
        if (decompressed) {
          JSON.parse(decompressed);
          return 'UTF-16 压缩的 JSON 数据';
        }
      } catch (e2) {}

      try {
        const decoded = atob(data);
        return 'Base64 编码数据';
      } catch (e3) {}

      if (data.includes('%')) {
        try {
          const decoded = decodeURIComponent(data);
          if (decoded !== data) {
            return 'URI 编码数据';
          }
        } catch (e4) {}
      }

      return '未知格式的文本数据';
    }
  }

  function formatBytes(bytes) {
    if (bytes === 0) return '0 字节';
    const k = 1024;
    const sizes = ['字节', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  function updateSizeInfo() {
    document.getElementById('original-size').textContent = formatBytes(originalSize);
    document.getElementById('processed-size').textContent = formatBytes(processedSize);
    
    let ratio = 0;
    if (originalSize > 0) {
      ratio = ((processedSize - originalSize) / originalSize * 100);
    }
    
    const ratioElement = document.getElementById('compression-ratio');
    ratioElement.textContent = `${ratio > 0 ? '+' : ''}${ratio.toFixed(1)}%`;
    ratioElement.style.color = ratio < 0 ? '#28a745' : ratio > 0 ? '#dc3545' : '#6c757d';
  }

  function showStatus(message, type) {
    compressorStatus.textContent = message;
    compressorStatus.className = `status ${type}`;
    compressorStatus.style.display = 'block';
    
    setTimeout(() => {
      compressorStatus.style.display = 'none';
    }, 3000);
  }

  // 实时检测输入数据
  inputData.addEventListener('input', () => {
    const data = inputData.value;
    originalSize = new Blob([data]).size;
    document.getElementById('original-size').textContent = formatBytes(originalSize);
    detectionResult.textContent = detectDataFormat(data);
  });

  // 加载文件
  const loadCompressorFileBtn = document.getElementById('load-compressor-file');
  if (loadCompressorFileBtn) {
    loadCompressorFileBtn.addEventListener('click', () => {
      const file = compressorFileInput.files[0];
      if (!file) {
        showStatus('请先选择一个文件', 'error');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        inputData.value = e.target.result;
        inputData.dispatchEvent(new Event('input'));
        showStatus('文件加载成功', 'success');
      };
      reader.onerror = () => showStatus('文件读取失败', 'error');
      reader.readAsText(file);
    });
  }

  // 处理数据
  const processDataBtn = document.getElementById('process-data');
  if (processDataBtn) {
    processDataBtn.addEventListener('click', () => {
      const data = inputData.value.trim();
      if (!data) {
        showStatus('请输入需要处理的数据', 'error');
        return;
      }

      const operation = document.querySelector('input[name="operation"]:checked').value;
      const type = compressionType.value;
      
      try {
        let result = '';
        
        if (operation === 'compress') {
          switch (type) {
            case 'utf16':
              result = LZString.compressToUTF16(data);
              break;
            case 'base64':
              result = btoa(unescape(encodeURIComponent(data)));
              break;
            case 'uri':
              result = encodeURIComponent(data);
              break;
          }
        } else {
          switch (type) {
            case 'utf16':
              result = LZString.decompressFromUTF16(data);
              if (!result) throw new Error('UTF-16 解压失败');
              break;
            case 'base64':
              result = decodeURIComponent(escape(atob(data)));
              break;
            case 'uri':
              result = decodeURIComponent(data);
              break;
          }
        }

        outputData.value = result;
        processedSize = new Blob([result]).size;
        updateSizeInfo();
        showStatus(`${operation === 'compress' ? '压缩' : '解压'}处理完成`, 'success');
        
      } catch (error) {
        showStatus(`处理失败: ${error.message}`, 'error');
      }
    });
  }

  // 清空数据
  const clearDataBtn = document.getElementById('clear-data');
  if (clearDataBtn) {
    clearDataBtn.addEventListener('click', () => {
      inputData.value = '';
      outputData.value = '';
      detectionResult.textContent = '等待输入数据...';
      originalSize = 0;
      processedSize = 0;
      updateSizeInfo();
      showStatus('数据已清空', 'info');
    });
  }

  // 复制结果
  const copyResultBtn = document.getElementById('copy-result');
  if (copyResultBtn) {
    copyResultBtn.addEventListener('click', () => {
      if (!outputData.value) {
        showStatus('没有可复制的内容', 'error');
        return;
      }
      
      navigator.clipboard.writeText(outputData.value).then(() => {
        showStatus('结果已复制到剪贴板', 'success');
      }).catch(() => {
        outputData.select();
        document.execCommand('copy');
        showStatus('结果已复制到剪贴板', 'success');
      });
    });
  }

  // 下载结果
  const downloadResultBtn = document.getElementById('download-result');
  if (downloadResultBtn) {
    downloadResultBtn.addEventListener('click', () => {
      if (!outputData.value) {
        showStatus('没有可下载的内容', 'error');
        return;
      }

      const operation = document.querySelector('input[name="operation"]:checked').value;
      const type = compressionType.value;
      const filename = `processed_${operation}_${type}_${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}.txt`;
      
      const blob = new Blob([outputData.value], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      showStatus('文件下载已开始', 'success');
    });
  }
}