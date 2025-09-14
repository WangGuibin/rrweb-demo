// 播放器功能
function initPlayer() {
  const loadButton = document.getElementById('loadButton');
  const loadFileButton = document.getElementById('loadFileButton');
  const sessionDataTextarea = document.getElementById('sessionData');
  const fileInput = document.getElementById('fileInput');
  const statusDiv = document.getElementById('player-status');
  const replayContainer = document.getElementById('replay');
  const autoDetectCompression = document.getElementById('autoDetectCompression');

  // 播放器控制元素
  const playPauseBtn = document.getElementById('play-pause-btn');
  const restartBtn = document.getElementById('restart-btn');
  const skipBackwardBtn = document.getElementById('skip-backward-btn');
  const skipForwardBtn = document.getElementById('skip-forward-btn');
  const timeDisplay = document.getElementById('time-display');
  const speedControl = document.getElementById('speed-control');
  const fullscreenBtn = document.getElementById('fullscreen-btn');
  const progressContainer = document.getElementById('progress-container');
  const progressBar = document.getElementById('progress-bar');
  const progressHandle = document.getElementById('progress-handle');
  const playerControls = document.getElementById('player-controls');

  let replayer;
  let originalWidth = 1920;
  let originalHeight = 1080;
  let isPlaying = false;
  let events = [];
  let totalTime = 0;
  let currentTime = 0;
  let startTime = 0;
  let progressTimer = null;
  let currentSpeed = 1;

  function updateStatus(message, type) {
    statusDiv.textContent = message;
    statusDiv.className = `status ${type}`;
    statusDiv.style.display = 'block';
  }

  // 播放器状态管理
  class PlayerState {
    constructor() {
      this.isPlaying = false;
      this.currentTime = 0;
      this.totalTime = 0;
      this.speed = 1;
    }

    setPlaying(playing) {
      this.isPlaying = playing;
      playPauseBtn.textContent = playing ? '⏸' : '▶';
      playPauseBtn.title = playing ? '暂停' : '播放';
    }

    setTime(current, total) {
      this.currentTime = current;
      this.totalTime = total;
      this.updateTimeDisplay();
      this.updateProgress();
    }

    updateTimeDisplay() {
      const currentFormatted = this.formatTime(this.currentTime);
      const totalFormatted = this.formatTime(this.totalTime);
      timeDisplay.textContent = `${currentFormatted} / ${totalFormatted}`;
    }

    updateProgress() {
      if (this.totalTime > 0) {
        const progress = (this.currentTime / this.totalTime) * 100;
        progressBar.style.width = `${progress}%`;
        progressHandle.style.left = `${progress}%`;
      }
    }

    formatTime(ms) {
      const seconds = Math.floor(ms / 1000);
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = seconds % 60;
      return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    }

    setSpeed(speed) {
      this.speed = speed;
      speedControl.value = speed;
    }
  }

  const playerState = new PlayerState();

  // 智能识别压缩格式
  function tryDecompressData(data) {
    if (!autoDetectCompression.checked) {
      return data;
    }

    try {
      JSON.parse(data);
      return data;
    } catch (e) {
      try {
        const decompressed = LZString.decompressFromUTF16(data);
        if (decompressed) {
          JSON.parse(decompressed);
          return decompressed;
        }
      } catch (e2) {}

      try {
        const base64Decoded = atob(data);
        JSON.parse(base64Decoded);
        return base64Decoded;
      } catch (e3) {}

      try {
        const uriDecoded = decodeURIComponent(data);
        if (uriDecoded !== data) {
          JSON.parse(uriDecoded);
          return uriDecoded;
        }
      } catch (e4) {}

      return data;
    }
  }

  // 时间跟踪功能
  function startProgressTracking() {
    if (progressTimer) {
      clearInterval(progressTimer);
    }
    
    progressTimer = setInterval(() => {
      if (playerState.isPlaying && replayer) {
        const elapsed = Date.now() - startTime;
        currentTime = Math.min(elapsed * currentSpeed, totalTime);
        playerState.setTime(currentTime, totalTime);
        
        if (currentTime >= totalTime) {
          playerState.setPlaying(false);
          clearInterval(progressTimer);
        }
      }
    }, 100);
  }

  function stopProgressTracking() {
    if (progressTimer) {
      clearInterval(progressTimer);
      progressTimer = null;
    }
  }

  // 计算事件总时长
  function calculateTotalTime(eventsList) {
    if (eventsList.length === 0) return 0;
    const firstEvent = eventsList[0];
    const lastEvent = eventsList[eventsList.length - 1];
    return lastEvent.timestamp - firstEvent.timestamp;
  }

  // 跳转到指定时间
  function seekTo(targetTime) {
    if (!replayer || !events.length) return;
    
    stopProgressTracking();
    
    try {
      replayer.pause();
    } catch (e) {
      console.log('Pause failed, continuing...');
    }
    
    const targetTimestamp = events[0].timestamp + targetTime;
    currentTime = targetTime;
    
    setTimeout(() => {
      try {
        replayer.play(targetTime);
        startTime = Date.now() - targetTime / currentSpeed;
        if (playerState.isPlaying) {
          startProgressTracking();
        }
        playerState.setTime(currentTime, totalTime);
      } catch (e) {
        console.error('Seek failed:', e);
      }
    }, 100);
  }

  // 加载并播放事件
  function loadAndPlay(eventsList) {
    const replayInnerContainer = document.getElementById('replay');
    
    events = eventsList;
    totalTime = calculateTotalTime(events);
    playerState.setTime(0, totalTime);

    try {
      if (replayer) {
        stopProgressTracking();
        replayer.pause();
        replayer = null;
      }

      replayInnerContainer.innerHTML = '';

      if (events.length > 0 && events[0].data) {
        if (events[0].data.width && events[0].data.height) {
          originalWidth = events[0].data.width;
          originalHeight = events[0].data.height;
        }
      }

      replayer = new rrweb.Replayer(events, {
        root: replayInnerContainer,
        width: originalWidth,
        height: originalHeight,
        speed: currentSpeed,
        skipInactive: false,
        showWarning: false,
        blockClass: 'rr-block',
        ignoreClass: 'rr-ignore',
        maskTextClass: 'rr-mask',
        inlineStylesheet: true,
        useVirtualDom: false,
        mouseTail: false,
      });
      
      replayer.on('start', () => {
        playerState.setPlaying(true);
        startTime = Date.now();
        startProgressTracking();
        playerControls.classList.add('show');
        updateStatus('播放中...', 'success');
      });
      
      replayer.on('pause', () => {
        playerState.setPlaying(false);
        stopProgressTracking();
        updateStatus('已暂停', 'success');
      });
      
      replayer.on('finish', () => {
        playerState.setPlaying(false);
        stopProgressTracking();
        updateStatus('播放完成', 'success');
      });
      
      replayer.on('error', (error) => {
        updateStatus(`播放错误: ${error.message}`, 'error');
      });

      function scaleReplay() {
        const wrapper = document.getElementById('replay-wrapper');
        const wrapperRect = wrapper.getBoundingClientRect();
        const availableWidth = wrapperRect.width - 40;
        const availableHeight = wrapperRect.height - 80;
        
        const scaleX = availableWidth / originalWidth;
        const scaleY = availableHeight / originalHeight;
        const scale = Math.min(scaleX, scaleY, 1);
        
        replayInnerContainer.style.transform = `scale(${scale})`;
        replayInnerContainer.style.transformOrigin = 'center center';
      }

      setTimeout(() => {
        scaleReplay();
        playerControls.classList.add('show');
        updateStatus('准备就绪，点击播放按钮开始', 'success');
      }, 500);

      window.addEventListener('resize', scaleReplay);
      
    } catch (e) {
      console.error('Error in loadAndPlay:', e);
      updateStatus(`播放器初始化错误: ${e.message}`, 'error');
    }
  }

  // 验证事件
  function validateEvents(events) {
    if (!Array.isArray(events)) {
      throw new Error('数据不是有效的事件数组');
    }
    
    if (events.length === 0) {
      throw new Error('事件数组为空');
    }
    
    const firstEvent = events[0];
    if (typeof firstEvent.type === 'undefined' || typeof firstEvent.timestamp === 'undefined') {
      throw new Error('数据格式不正确，缺少必要的 type 或 timestamp 字段');
    }
  }

  // 从文本框加载
  loadButton.addEventListener('click', () => {
    const dataStr = sessionDataTextarea.value.trim();
    if (!dataStr) {
      updateStatus('请输入会话数据', 'error');
      return;
    }

    let events;
    try {
      const processedData = tryDecompressData(dataStr);
      events = JSON.parse(processedData);
      validateEvents(events);
    } catch (e) {
      updateStatus(`数据解析失败: ${e.message}`, 'error');
      return;
    }

    loadAndPlay(events);
  });

  // 加载文件到文本框
  loadFileButton.addEventListener('click', () => {
    const file = fileInput.files[0];
    if (!file) {
      updateStatus('请先选择文件', 'error');
      return;
    }

    updateStatus('正在加载文件...', 'info');
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const processedData = tryDecompressData(e.target.result);
        const events = JSON.parse(processedData);
        sessionDataTextarea.value = JSON.stringify(events, null, 2);
        updateStatus('文件已加载，点击"加载并播放"开始播放', 'success');
      } catch (err) {
        updateStatus(`文件解析失败: ${err.message}`, 'error');
      }
    };
    reader.onerror = () => updateStatus('文件读取失败', 'error');
    reader.readAsText(file);
  });

  // 播放器控制事件
  playPauseBtn.addEventListener('click', () => {
    if (!replayer) return;
    
    if (playerState.isPlaying) {
      replayer.pause();
    } else {
      replayer.play(currentTime);
      startTime = Date.now() - currentTime / currentSpeed;
      startProgressTracking();
    }
  });

  restartBtn.addEventListener('click', () => {
    if (replayer) {
      seekTo(0);
      if (!playerState.isPlaying) {
        replayer.play(0);
        startTime = Date.now();
        startProgressTracking();
      }
    }
  });

  skipBackwardBtn.addEventListener('click', () => {
    if (replayer) {
      const newTime = Math.max(0, currentTime - 10000);
      seekTo(newTime);
    }
  });

  skipForwardBtn.addEventListener('click', () => {
    if (replayer) {
      const newTime = Math.min(totalTime, currentTime + 10000);
      seekTo(newTime);
    }
  });

  // 进度条控制
  progressContainer.addEventListener('click', (e) => {
    if (!replayer || totalTime === 0) return;
    
    const rect = progressContainer.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const progress = clickX / rect.width;
    const newTime = progress * totalTime;
    
    seekTo(newTime);
  });

  // 进度条拖拽
  let isDragging = false;
  
  progressHandle.addEventListener('mousedown', (e) => {
    isDragging = true;
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging || !replayer || totalTime === 0) return;
    
    const rect = progressContainer.getBoundingClientRect();
    const mouseX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const progress = mouseX / rect.width;
    const newTime = progress * totalTime;
    
    playerState.setTime(newTime, totalTime);
    e.preventDefault();
  });

  document.addEventListener('mouseup', (e) => {
    if (isDragging) {
      isDragging = false;
      
      if (replayer && totalTime > 0) {
        const rect = progressContainer.getBoundingClientRect();
        const mouseX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const progress = mouseX / rect.width;
        const newTime = progress * totalTime;
        
        seekTo(newTime);
      }
    }
  });

  // 速度控制
  speedControl.addEventListener('change', (e) => {
    const speed = parseFloat(e.target.value);
    currentSpeed = speed;
    playerState.setSpeed(speed);
    
    if (replayer) {
      replayer.setSpeed(speed);
      
      if (playerState.isPlaying) {
        startTime = Date.now() - currentTime / currentSpeed;
      }
    }
  });

  // 全屏控制
  fullscreenBtn.addEventListener('click', () => {
    const replayContainer = document.querySelector('.replay-container');
    
    if (!document.fullscreenElement) {
      replayContainer.classList.add('fullscreen-mode');
      fullscreenBtn.textContent = '⊞';
      fullscreenBtn.title = '退出全屏';
      
      if (replayContainer.requestFullscreen) {
        replayContainer.requestFullscreen();
      }
    } else {
      replayContainer.classList.remove('fullscreen-mode');
      fullscreenBtn.textContent = '⛶';
      fullscreenBtn.title = '全屏';
      
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  });

  // 全屏状态监听
  document.addEventListener('fullscreenchange', () => {
    const replayContainer = document.querySelector('.replay-container');
    
    if (!document.fullscreenElement) {
      replayContainer.classList.remove('fullscreen-mode');
      fullscreenBtn.textContent = '⛶';
      fullscreenBtn.title = '全屏';
    }
  });

  // 键盘快捷键
  document.addEventListener('keydown', (e) => {
    if (!replayer || !events.length) return;
    
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    
    switch (e.key) {
      case ' ':
      case 'k':
        e.preventDefault();
        playPauseBtn.click();
        break;
      case 'ArrowLeft':
        e.preventDefault();
        skipBackwardBtn.click();
        break;
      case 'ArrowRight':
        e.preventDefault();
        skipForwardBtn.click();
        break;
      case 'Home':
        e.preventDefault();
        restartBtn.click();
        break;
      case 'f':
        e.preventDefault();
        fullscreenBtn.click();
        break;
      case 'ArrowUp':
        e.preventDefault();
        const currentSpeedIndex = Array.from(speedControl.options).findIndex(opt => opt.selected);
        if (currentSpeedIndex < speedControl.options.length - 1) {
          speedControl.selectedIndex = currentSpeedIndex + 1;
          speedControl.dispatchEvent(new Event('change'));
        }
        break;
      case 'ArrowDown':
        e.preventDefault();
        const currentSpeedIndexDown = Array.from(speedControl.options).findIndex(opt => opt.selected);
        if (currentSpeedIndexDown > 0) {
          speedControl.selectedIndex = currentSpeedIndexDown - 1;
          speedControl.dispatchEvent(new Event('change'));
        }
        break;
    }
  });
}