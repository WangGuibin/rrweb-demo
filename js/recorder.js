// 录制工具事件初始化
function initRecorderEvents() {
  // 检查是否已经初始化过
  if (window.recorderEventsInitialized) {
    return;
  }

  let events = [];
  let isRecording = false;
  const iframe = document.getElementById('demo-iframe');
  
  const startBtn = document.getElementById('start-recording');
  const stopBtn = document.getElementById('stop-recording');
  const clearBtn = document.getElementById('clear-recording');
  const saveBtn = document.getElementById('save-recording');
  const statusSpan = document.getElementById('recording-status');
  const eventCountSpan = document.getElementById('event-count');
  const eventsPreview = document.getElementById('events-preview');
  const recorderStatus = document.getElementById('recorder-status');


  // 标记已初始化
  window.recorderEventsInitialized = true;

  function updateStatus(message, type) {
    recorderStatus.textContent = message;
    recorderStatus.className = `status ${type}`;
    recorderStatus.style.display = 'block';
    
    setTimeout(() => {
      recorderStatus.style.display = 'none';
    }, 3000);
  }

  function updateUI() {
    startBtn.disabled = isRecording;
    stopBtn.disabled = !isRecording;
    clearBtn.disabled = isRecording;
    saveBtn.disabled = isRecording || events.length === 0;
    
    if (isRecording) {
      statusSpan.textContent = '录制中';
      statusSpan.style.background = '#dc3545';
    } else {
      statusSpan.textContent = events.length > 0 ? '已停止' : '就绪';
      statusSpan.style.background = events.length > 0 ? '#6c757d' : '#28a745';
    }
  }

  function updateEventCount() {
    eventCountSpan.textContent = events.length;
    saveBtn.disabled = isRecording || events.length === 0;
  }

  function updatePreview() {
    if (events.length > 0) {
      const recentEvents = events.slice(-5);
      eventsPreview.value = JSON.stringify(recentEvents, null, 2);
      eventsPreview.scrollTop = eventsPreview.scrollHeight;
    }
  }

  // 设置iframe内容
  function setupIframe() {
    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
    iframeDoc.open();
    iframeDoc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>演示页面</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; background: linear-gradient(45deg, #f0f2f5, #e8f4fd); }
          .demo-area { max-width: 600px; margin: 0 auto; }
          .card { background: white; padding: 20px; margin: 15px 0; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
          button { padding: 10px 20px; margin: 5px; background: #667eea; color: white; border: none; border-radius: 5px; cursor: pointer; }
          button:hover { background: #5a67d8; }
          input, textarea { width: 100%; padding: 8px; margin: 5px 0; border: 1px solid #ddd; border-radius: 4px; }
          .counter { font-size: 24px; text-align: center; margin: 20px 0; }
          .animated-box { width: 100px; height: 100px; background: #667eea; margin: 20px auto; border-radius: 8px; transition: all 0.3s ease; }
          .animated-box:hover { transform: scale(1.1) rotate(5deg); background: #5a67d8; }
        </style>
      </head>
      <body>
        <div class="demo-area">
          <h1>🎮 互动演示页面</h1>
          
          <div class="card">
            <h3>计数器</h3>
            <div class="counter">计数: <span id="count">0</span></div>
            <button onclick="increment()">增加</button>
            <button onclick="decrement()">减少</button>
            <button onclick="reset()">重置</button>
          </div>

          <div class="card">
            <h3>表单输入</h3>
            <input type="text" placeholder="在这里输入文本..." id="textInput">
            <textarea placeholder="多行文本..." id="textArea" rows="3"></textarea>
            <button onclick="clearInputs()">清空输入</button>
          </div>

          <div class="card">
            <h3>动画元素</h3>
            <div class="animated-box" onclick="changeColor()"></div>
            <p style="text-align: center;">点击或悬停上方的方块</p>
          </div>

          <div class="card">
            <h3>切换元素</h3>
            <button onclick="toggleElement()">显示/隐藏</button>
            <div id="hiddenElement" style="display: none; padding: 15px; background: #f8f9fa; margin-top: 10px; border-radius: 4px;">
              这是一个可以切换显示的元素！
            </div>
          </div>
        </div>

        <script>
          let count = 0;
          let colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'];
          let colorIndex = 0;

          function increment() { document.getElementById('count').textContent = ++count; }
          function decrement() { document.getElementById('count').textContent = --count; }
          function reset() { count = 0; document.getElementById('count').textContent = count; }
          
          function clearInputs() {
            document.getElementById('textInput').value = '';
            document.getElementById('textArea').value = '';
          }
          
          function changeColor() {
            const box = document.querySelector('.animated-box');
            colorIndex = (colorIndex + 1) % colors.length;
            box.style.background = colors[colorIndex];
          }
          
          function toggleElement() {
            const element = document.getElementById('hiddenElement');
            element.style.display = element.style.display === 'none' ? 'block' : 'none';
          }

          // 监听来自父窗口的消息
          window.addEventListener('message', (event) => {
            if (event.data.type === 'START_RECORDING' && typeof rrweb !== 'undefined') {
              window.stopFn = rrweb.record({
                emit(event) {
                  window.parent.postMessage({ type: 'RRWEB_EVENT', event }, '*');
                }
              });
              window.parent.postMessage({ type: 'RECORDING_STATUS', status: 'started' }, '*');
            } else if (event.data.type === 'STOP_RECORDING' && window.stopFn) {
              window.stopFn();
              window.parent.postMessage({ type: 'RECORDING_STATUS', status: 'stopped' }, '*');
            }
          });
        </script>
        <script src="https://cdn.jsdelivr.net/npm/rrweb@latest/dist/rrweb.min.js"></script>
      </body>
      </html>
    `);
    iframeDoc.close();
  }

  // 开始录制
  startBtn.addEventListener('click', () => {
    events = [];
    isRecording = true;
    updateUI();
    updateStatus('录制已开始，请在右侧演示页面进行操作', 'success');
    
    iframe.contentWindow.postMessage({ type: 'START_RECORDING' }, '*');
  });

  // 停止录制
  stopBtn.addEventListener('click', () => {
    isRecording = false;
    updateUI();
    updateStatus('录制已停止', 'info');
    
    iframe.contentWindow.postMessage({ type: 'STOP_RECORDING' }, '*');
  });

  // 清空录制
  clearBtn.addEventListener('click', () => {
    events = [];
    isRecording = false;
    updateUI();
    eventsPreview.value = '';
    updateStatus('录制数据已清空', 'info');
  });

  // 保存录制
  saveBtn.addEventListener('click', () => {
    if (events.length === 0) {
      updateStatus('没有可保存的录制数据', 'error');
      return;
    }

    const compressExport = document.getElementById('compress-export').checked;
    let dataToSave = JSON.stringify(events);
    let filename = `rrweb-recording-${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}.txt`;
    
    if (compressExport) {
      dataToSave = LZString.compressToUTF16(dataToSave);
      filename = filename.replace('.txt', '-compressed.txt');
    }

    const blob = new Blob([dataToSave], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    updateStatus(`录制文件已保存 (${compressExport ? '已压缩' : '未压缩'})`, 'success');
  });

  // 监听来自 iframe 的消息
  window.addEventListener('message', (event) => {
    if (event.data.type === 'RRWEB_EVENT') {
      events.push(event.data.event);
      updateEventCount();
      updatePreview();
    } else if (event.data.type === 'RECORDING_STATUS') {
      if (event.data.status === 'started') {
        statusSpan.textContent = '录制中';
        statusSpan.style.background = '#dc3545';
      } else if (event.data.status === 'stopped') {
        statusSpan.textContent = '已停止';
        statusSpan.style.background = '#6c757d';
      }
    }
  });

  // 初始化UI状态和iframe
  updateUI();
  setTimeout(setupIframe, 100);
}