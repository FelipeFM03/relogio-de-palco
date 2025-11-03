document.addEventListener('DOMContentLoaded', () => {
    // --- VARIÁVEIS DE CONFIGURAÇÃO ---
    const ABSOLUTE_MAX_TOP_VH = 18; 
    const ABSOLUTE_MAX_BOTTOM_VH = 35; 
    const ABSOLUTE_MAX_SIMPLE_VH = 38;
    const STORAGE_KEY = 'stageTimerState'; 
    const IS_CONTROL_PANEL = document.getElementById('control-panel') !== null; 

    // Array para armazenar o estado de cada relógio
    const timerState = [
        { id: 1, type: 'clock', totalSeconds: 0, intervalId: null, isRunning: false, isPreviewAlarmOn: false, initialTimeSet: false }, 
        { id: 2, type: 'timer', totalSeconds: 300, intervalId: null, isRunning: false, initialTimeSet: true }, 
        { id: 3, type: 'timer', totalSeconds: 600, intervalId: null, isRunning: false, initialTimeSet: true }
    ];

    // NOVO: Estado global para o Recado Rápido
    let quickMessageState = {
        text: null,
        expiresAt: null, // Timestamp de quando deve sumir
        timeoutId: null,  // Referência ao setTimeout
        color: '#FF0000', // Cor padrão
        isBlinking: false // Não pisca por padrão
    };


    // --- Referências ao DOM ---
    const fontSizeInput = document.getElementById('font-size');
    const fontSizeValueSpan = document.getElementById('font-size-value');
    const controlPanel = document.getElementById('control-panel');
    const stageView = document.getElementById('stage-view');
    const toggleViewBtn = document.getElementById('toggle-view-btn');
    const hideViewBtn = document.getElementById('hide-view-btn');
    const fullscreenHourBtn = document.getElementById('fullscreen-hour-btn');

    // NOVAS Referências ao DOM (Recado Rápido)
    const quickMessageTextInput = document.getElementById('quick-message-text');
    const quickMessageDurationInput = document.getElementById('quick-message-duration');
    const quickMessageColorInput = document.getElementById('quick-message-color'); // NOVO
    const blinkQuickMessageCheckbox = document.getElementById('blink-quick-message'); // NOVO
    const sendQuickMessageBtn = document.getElementById('send-quick-message-btn');
    const quickMessageDisplay = document.getElementById('quick-message-display');
    const previewQuickMessageDisplay = document.getElementById('preview-quick-message');
    const stageDisplay3 = document.getElementById('stage-display-3');
    const previewBox3 = document.getElementById('preview-box-3');


    // Funções Auxiliares (Mantidas)
    function formatTime(seconds) {
        const sign = seconds < 0 ? '-' : '';
        const absSeconds = Math.abs(seconds);
        const hrs = Math.floor(absSeconds / 3600);
        const mins = Math.floor((absSeconds % 3600) / 60);
        const secs = Math.floor((absSeconds % 60));
        return `${sign}${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    
    function getElements(id) {
        const elements = {
            messageInput: document.getElementById(`message-${id}`),
            colorInput: document.getElementById(`color-${id}`),
            timerDisplay: document.getElementById(`timer-display-${id}`),
            timerMessage: document.getElementById(`timer-message-${id}`),
            previewTime: document.getElementById(`preview-time-${id}`),
            previewMessage: document.getElementById(`preview-message-${id}`),
        };
        if (id === 2 || id === 3) { 
            Object.assign(elements, {
                hoursInput: document.getElementById(`hours-${id}`),
                minutesInput: document.getElementById(`minutes-${id}`),
                secondsInput: document.getElementById(`seconds-${id}`),
                startBtn: document.getElementById(`start-btn-${id}`),
                resetBtn: document.getElementById(`reset-btn-${id}`),
                toggleAlarmBtn: document.getElementById(`toggle-alarm-btn-${id}`)
            });
        }
        return elements;
    }

    // --- Lógica de Local Storage (MODIFICADA) ---
    function saveStateToLocalStorage(data = null) {
        if (!IS_CONTROL_PANEL) return;
        
        if (data === null) {
            const state = { 
                scale: fontSizeInput.value, 
                isSimpleMode: stageView.classList.contains('simple-mode'),
                timers: [],
                // Salva o estado atual do recado rápido (com cor e piscar)
                quickMessage: {
                    text: quickMessageState.text,
                    expiresAt: quickMessageState.expiresAt,
                    color: quickMessageState.color, // NOVO
                    isBlinking: quickMessageState.isBlinking // NOVO
                }
            };

            timerState.forEach(s => {
                const e = getElements(s.id);
                let baseSec;
                if (s.type === 'timer' && e.hoursInput) {
                    if (s.id === 2) {
                        baseSec = ((parseInt(e.hoursInput.value) || 0) * 100) + (parseInt(e.minutesInput.value) || 0);
                    } else {
                        baseSec = ((parseInt(e.hoursInput.value) || 0) * 3600) + ((parseInt(e.minutesInput.value) || 0) * 60) + (parseInt(e.secondsInput.value) || 0);
                    }
                } else {
                    baseSec = 0;
                }

                state.timers.push({
                    id: s.id, type: s.type, totalSeconds: s.totalSeconds, isRunning: s.isRunning,
                    initialTimeSet: s.initialTimeSet, color: e.colorInput.value, message: e.messageInput.value, 
                    baseSeconds: baseSec 
                });
            });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } else {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        }
    }

    function loadStateFromLocalStorage() {
        const savedState = localStorage.getItem(STORAGE_KEY);
        if (!savedState) return false;

        const data = JSON.parse(savedState);
        
        // 1. Aplica estado visual (escala, modo simples)
        if (IS_CONTROL_PANEL) {
            fontSizeInput.value = data.scale;
            fontSizeValueSpan.textContent = `${data.scale}%`;
        }
        if (data.isSimpleMode) {
             stageView.classList.add('simple-mode');
             if (IS_CONTROL_PANEL && fullscreenHourBtn) fullscreenHourBtn.textContent = 'Voltar para Configurações (Modo Simples)';
        } else {
             stageView.classList.remove('simple-mode');
             if (IS_CONTROL_PANEL && fullscreenHourBtn) fullscreenHourBtn.textContent = 'Hora em Tela Cheia (Modo Simples)';
        }
        
        // 2. Aplica estado dos timers
        data.timers.forEach(tData => {
            const id = tData.id;
            const state = timerState[id - 1];
            const elements = getElements(id);
            
            if (state.intervalId) clearInterval(state.intervalId);

            state.totalSeconds = tData.totalSeconds;
            state.isRunning = tData.isRunning;
            state.initialTimeSet = tData.initialTimeSet;
            
            if (IS_CONTROL_PANEL && state.type === 'timer') {
                if (id === 2) {
                    const targetTime = tData.baseSeconds || 2100;
                    elements.hoursInput.value = Math.floor(targetTime / 100);
                    elements.minutesInput.value = targetTime % 100;
                } else if (id === 3) {
                    const hrs = Math.floor(tData.baseSeconds / 3600);
                    const mins = Math.floor((tData.baseSeconds % 3600) / 60);
                    const secs = Math.floor((tData.baseSeconds % 60));
                    elements.hoursInput.value = hrs;
                    elements.minutesInput.value = mins;
                    elements.secondsInput.value = secs;
                }
            }
            if (IS_CONTROL_PANEL) {
                elements.colorInput.value = tData.color;
                elements.messageInput.value = tData.message;
            }

            if (state.isRunning && state.type === 'timer') {
                state.intervalId = setInterval(() => updateTimer(id), 1000);
            } else if (state.type === 'clock') {
                state.intervalId = setInterval(() => { updateClock(); applyCustomizations(id); }, 1000);
            }
            
            applyCustomizations(id); 
            
            if (IS_CONTROL_PANEL && state.type === 'timer') {
                elements.startBtn.textContent = state.isRunning ? 'Pausar' : (state.initialTimeSet ? 'Continuar' : 'Iniciar');
            }
        });

        // 3. NOVO: Aplica estado do Recado Rápido
        if (data.quickMessage) {
            quickMessageState.text = data.quickMessage.text;
            quickMessageState.expiresAt = data.quickMessage.expiresAt;
            quickMessageState.color = data.quickMessage.color || '#FF0000'; // Usa valor salvo ou padrão
            quickMessageState.isBlinking = data.quickMessage.isBlinking || false; // Usa valor salvo ou padrão
            
            if (IS_CONTROL_PANEL) { // Atualiza os inputs do painel
                quickMessageTextInput.value = quickMessageState.text || '';
                quickMessageColorInput.value = quickMessageState.color;
                blinkQuickMessageCheckbox.checked = quickMessageState.isBlinking;
            }

        } else {
            quickMessageState.text = null;
            quickMessageState.expiresAt = null;
            quickMessageState.color = '#FF0000'; // Volta ao padrão
            quickMessageState.isBlinking = false; // Volta ao padrão
        }
        applyQuickMessageState(); // Mostra ou esconde o recado com base no estado carregado

        return true; 
    }

    window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY) {
            loadStateFromLocalStorage();
        }
    });

    // --- NOVAS FUNÇÕES DE RECADO RÁPIDO (MODIFICADAS) ---

    /**
     * Mostra ou esconde o Recado Rápido com base no quickMessageState global.
     * Esta função é o "cérebro" do recado.
     */
    function applyQuickMessageState() {
        // Limpa qualquer timeout anterior para evitar duplicação
        if (quickMessageState.timeoutId) {
            clearTimeout(quickMessageState.timeoutId);
            quickMessageState.timeoutId = null;
        }

        const remainingTime = quickMessageState.expiresAt ? quickMessageState.expiresAt - Date.now() : -1;

        if (quickMessageState.text && remainingTime > 0) {
            // MOSTRAR MENSAGEM
            if (quickMessageDisplay) {
                quickMessageDisplay.textContent = quickMessageState.text;
                quickMessageDisplay.style.color = quickMessageState.color; // Aplica a cor
                if (quickMessageState.isBlinking) { // Aplica o piscar se ativo
                    quickMessageDisplay.classList.add('blink-quick-message');
                } else {
                    quickMessageDisplay.classList.remove('blink-quick-message');
                }
            }
            if (previewQuickMessageDisplay) {
                previewQuickMessageDisplay.textContent = quickMessageState.text;
                previewQuickMessageDisplay.style.color = quickMessageState.color; // Aplica a cor
                if (quickMessageState.isBlinking) { // Aplica o piscar se ativo
                    previewQuickMessageDisplay.classList.add('blink-quick-message');
                } else {
                    previewQuickMessageDisplay.classList.remove('blink-quick-message');
                }
            }
            
            if (stageDisplay3) stageDisplay3.classList.add('message-overlay-active');
            if (previewBox3) previewBox3.classList.add('message-overlay-active');

            // Agenda a remoção da mensagem
            quickMessageState.timeoutId = setTimeout(() => {
                quickMessageState.text = null;
                quickMessageState.expiresAt = null;
                quickMessageState.color = '#FF0000'; // Volta ao padrão
                quickMessageState.isBlinking = false; // Volta ao padrão
                applyQuickMessageState(); // Chama a si mesmo para esconder
                
                // Salva o estado "limpo" (só o painel de controle faz isso)
                if (IS_CONTROL_PANEL) {
                    saveStateToLocalStorage();
                }
            }, remainingTime);

        } else {
            // ESCONDER MENSAGEM
            if (quickMessageDisplay) {
                quickMessageDisplay.textContent = '';
                quickMessageDisplay.style.color = ''; // Limpa a cor
                quickMessageDisplay.classList.remove('blink-quick-message'); // Remove o piscar
            }
            if (previewQuickMessageDisplay) {
                previewQuickMessageDisplay.textContent = '';
                previewQuickMessageDisplay.style.color = ''; // Limpa a cor
                previewQuickMessageDisplay.classList.remove('blink-quick-message'); // Remove o piscar
            }
            
            if (stageDisplay3) stageDisplay3.classList.remove('message-overlay-active');
            if (previewBox3) previewBox3.classList.remove('message-overlay-active');
        }
    }

    /**
     * Chamado quando o botão "Enviar Recado" é clicado.
     */
    function sendQuickMessage() {
        const text = quickMessageTextInput.value;
        const duration = parseInt(quickMessageDurationInput.value) || 10; // Padrão de 10 seg
        const color = quickMessageColorInput.value; // NOVO: pega a cor
        const isBlinking = blinkQuickMessageCheckbox.checked; // NOVO: pega o estado do piscar

        if (!text) {
            alert("Por favor, digite um recado para enviar.");
            return;
        }

        // Define o estado global (com cor e piscar)
        quickMessageState.text = text;
        quickMessageState.expiresAt = Date.now() + (duration * 1000);
        quickMessageState.color = color; // NOVO
        quickMessageState.isBlinking = isBlinking; // NOVO

        // Aplica o estado (mostra o recado e agenda o timeout)
        applyQuickMessageState();
        
        // Salva e sincroniza com a outra aba
        saveStateToLocalStorage();
    }


    // --- FUNÇÕES DE LÓGICA DE DISPLAY (Mantidas) ---
    
    function applyPreviewAlarm(id, isOn, message) {
        const state = timerState[id - 1];
        const elements = getElements(id);
        const color = elements.colorInput.value;

        if (isOn) {
            elements.previewTime.classList.add('alert', 'blink-preview');
            elements.previewMessage.classList.add('exceeded-text');
            elements.previewMessage.textContent = message;
            if (id !== 1 && elements.toggleAlarmBtn) elements.toggleAlarmBtn.textContent = 'Desligar Alarme';
            state.isPreviewAlarmOn = true;
        } else {
            elements.previewTime.classList.remove('alert', 'blink-preview');
            elements.previewMessage.classList.remove('exceeded-text');
            elements.previewMessage.textContent = message;
            if (id !== 1 && elements.toggleAlarmBtn) elements.toggleAlarmBtn.textContent = 'Simular Alarme';
            elements.previewTime.style.color = color;
            state.isPreviewAlarmOn = false;
        }
    }

    function updateClock() {
        const elements = getElements(1);
        const now = new Date();
        const hrs = String(now.getHours()).padStart(2, '0');
        const mins = String(now.getMinutes()).padStart(2, '0');
        const secs = String(now.getSeconds()).padStart(2, '0');
        const formattedTime = `${hrs}:${mins}:${secs}`;
        
        elements.timerDisplay.textContent = formattedTime;
        elements.previewTime.textContent = formattedTime;
    }


    function updateTimer(id) {
        const state = timerState[id - 1];
        const elements = getElements(id);
        
        state.totalSeconds--;
        const formattedTime = formatTime(state.totalSeconds);
        elements.timerDisplay.textContent = formattedTime;
        elements.previewTime.textContent = formattedTime;
        
        const exceeded = state.totalSeconds < 0;

        if (exceeded || state.totalSeconds === 0) {
            elements.timerDisplay.classList.add('alert', 'blink'); 
            elements.timerMessage.textContent = 'TEMPO EXCEDIDO!';
            elements.timerMessage.classList.add('exceeded-text');
        } 
        
        applyPreviewAlarm(id, exceeded, exceeded ? 'TEMPO EXCEDIDO!' : elements.messageInput.value);
        saveStateToLocalStorage(); 
    }

    function applyCustomizations(id) {
        const elements = getElements(id);
        const sliderPercentage = fontSizeInput.value;
        const color = elements.colorInput.value;
        const isSimpleModeActive = stageView.classList.contains('simple-mode');

        let maxVH;
        if (isSimpleModeActive && id === 1) {
            maxVH = ABSOLUTE_MAX_SIMPLE_VH;
        } else if (id === 1 || id === 2) { 
            maxVH = ABSOLUTE_MAX_TOP_VH;
        } else { 
            maxVH = ABSOLUTE_MAX_BOTTOM_VH;
        }

        const stageVH = (sliderPercentage / 100) * maxVH; 
        
        elements.timerDisplay.style.fontSize = `${stageVH}vh`; 
        elements.timerDisplay.style.color = color;
        elements.timerDisplay.style.textShadow = `0 0 10px ${color}80`;
        elements.timerMessage.textContent = elements.messageInput.value;

        const previewScaleFactor = (id === 3) ? 0.2 : 0.45; 
        const previewVH = stageVH * previewScaleFactor; 

        elements.previewTime.style.fontSize = `${previewVH}vh`;
        elements.previewTime.style.color = color;
        elements.previewMessage.textContent = elements.messageInput.value;
        
        elements.timerMessage.style.color = 'white';
        
        const state = timerState[id - 1];
        if (state.totalSeconds > 0 && state.type === 'timer') {
             elements.timerDisplay.classList.remove('alert', 'blink');
             elements.timerMessage.classList.remove('exceeded-text');
        }
        
        saveStateToLocalStorage(); 
    }

    // --- FUNÇÕES DE CONTROLE PRINCIPAL (Mantidas) ---

    function calculateTargetTimeSeconds(elements) {
        const targetHrs = parseInt(elements.hoursInput.value) || 0;
        const targetMins = parseInt(elements.minutesInput.value) || 0;

        const now = new Date();
        const endTime = new Date(); 
        
        endTime.setHours(targetHrs);
        endTime.setMinutes(targetMins);
        endTime.setSeconds(0);
        endTime.setMilliseconds(0);

        const diffMs = endTime.getTime() - now.getTime();
        return Math.round(diffMs / 1000);
    }

    function calculateDurationSeconds(elements) {
        const hrs = parseInt(elements.hoursInput.value) || 0;
        const mins = parseInt(elements.minutesInput.value) || 0;
        const secs = parseInt(elements.secondsInput.value) || 0;
        return (hrs * 3600) + (mins * 60) + secs;
    }


    function startTimer(id) {
        const state = timerState[id - 1];
        const elements = getElements(id);
        
        if (state.intervalId) { // Pausar
            clearInterval(state.intervalId);
            state.intervalId = null;
            state.isRunning = false;
            elements.startBtn.textContent = 'Continuar';
        } else { // Iniciar ou Continuar
            if (!state.initialTimeSet) {
                
                if (id === 2) {
                    state.totalSeconds = calculateTargetTimeSeconds(elements);
                } else if (id === 3) {
                    state.totalSeconds = calculateDurationSeconds(elements);
                    if (state.totalSeconds <= 0) { alert(`Por favor, defina um tempo positivo para o Relógio ${id}.`); return; }
                }

                state.initialTimeSet = true;
                applyCustomizations(id);
            }
            state.isRunning = true;
            state.intervalId = setInterval(() => updateTimer(id), 1000);
            elements.startBtn.textContent = 'Pausar';
        }
        saveStateToLocalStorage();
    }

    function resetTimer(id) {
        const state = timerState[id - 1];
        const elements = getElements(id);

        clearInterval(state.intervalId);
        state.intervalId = null;
        state.isRunning = false;
        state.initialTimeSet = false;

        if (id === 2) {
            state.totalSeconds = calculateTargetTimeSeconds(elements);
        } else if (id === 3) {
            state.totalSeconds = calculateDurationSeconds(elements);
        }

        const formattedTime = formatTime(state.totalSeconds);
        elements.timerDisplay.textContent = formattedTime;
        elements.previewTime.textContent = formattedTime; 
        
        applyCustomizations(id); 
        elements.startBtn.textContent = 'Iniciar';
        saveStateToLocalStorage();
    }
    
    function toggleSimpleHourMode() {
        if (!IS_CONTROL_PANEL) return;

        const isSimpleMode = stageView.classList.contains('simple-mode');

        if (isSimpleMode) {
            stageView.classList.remove('simple-mode');
            fullscreenHourBtn.textContent = 'Hora em Tela Cheia (Modo Simples)';
        } else {
            stageView.classList.add('simple-mode');
            fullscreenHourBtn.textContent = 'Voltar para Configurações (Modo Simples)';
        }
        
        applyCustomizations(1); 
        applyCustomizations(2); 
        applyCustomizations(3);
        saveStateToLocalStorage(); 
        
        toggleView(true);
    }
    
    function exitFullscreen() {
        if (document.exitFullscreen) {
            document.exitFullscreen();
        } else if (document.mozCancelFullScreen) {
            document.mozCancelFullScreen();
        } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        } else if (document.msExitFullscreen) {
            document.msExitFullscreen();
        }
    }

    function toggleView(showStage) {
        if (showStage) {
            [1, 2, 3].forEach(applyCustomizations);
            
            const requestFullscreen = stageView.requestFullscreen || stageView.webkitRequestFullscreen || stageView.mozRequestFullScreen || stageView.msRequestFullscreen;
            if (requestFullscreen) {
                requestFullscreen.call(stageView);
            }
            
            toggleViewBtn.classList.add('hidden');
            controlPanel.classList.add('hidden');
            stageView.classList.remove('hidden');
        } else {
            exitFullscreen(); 
            
            stageView.classList.remove('simple-mode');
            stageView.classList.add('hidden');
            controlPanel.classList.remove('hidden');
            toggleViewBtn.classList.remove('hidden');
        }
    }


    // --- LÓGICA DE INICIALIZAÇÃO PRINCIPAL ---

    function initializeTimers(isLoadedFromStorage) {
        [1, 2, 3].forEach(id => {
            const state = timerState[id-1];
            const elements = getElements(id);

            if (IS_CONTROL_PANEL && !isLoadedFromStorage) {
                if (state.type === 'timer') {
                    if (id === 2) { 
                        elements.hoursInput.value = 21; 
                        elements.minutesInput.value = 0; 
                    }
                    if (id === 3) { 
                        elements.minutesInput.value = 10; 
                        elements.secondsInput.value = 0; 
                    }
                    resetTimer(id);
                } else if (state.type === 'clock') {
                    updateClock();
                }
            } else if (!IS_CONTROL_PANEL) {
                if (state.type === 'timer' && state.isRunning) {
                     state.intervalId = setInterval(() => updateTimer(id), 1000);
                } else if (state.type === 'clock') {
                    state.intervalId = setInterval(() => { updateClock(); applyCustomizations(id); }, 1000);
                }
            }
            
            applyCustomizations(id);
        });
        
        applyQuickMessageState();
    }

    // --- EXECUÇÃO ---

    const loaded = loadStateFromLocalStorage();
    
    if (IS_CONTROL_PANEL) { 
        [1, 2, 3].forEach(id => {
            const elements = getElements(id);
            
            elements.colorInput.addEventListener('input', () => applyCustomizations(id));
            elements.messageInput.addEventListener('input', () => applyCustomizations(id));
            
            if (timerState[id-1].type === 'timer') { 
                elements.hoursInput.addEventListener('input', () => { if (!timerState[id-1].isRunning) resetTimer(id); });
                elements.minutesInput.addEventListener('input', () => { if (!timerState[id-1].isRunning) resetTimer(id); });
                if (id === 3) { 
                    elements.secondsInput.addEventListener('input', () => { if (!timerState[id-1].isRunning) resetTimer(id); });
                }
                
                elements.startBtn.addEventListener('click', () => startTimer(id));
                elements.resetBtn.addEventListener('click', () => resetTimer(id));
                elements.toggleAlarmBtn.addEventListener('click', () => {
                    applyPreviewAlarm(id, !timerState[id-1].isPreviewAlarmOn, !timerState[id-1].isPreviewAlarmOn ? 'TEMPO EXCEDIDO!' : elements.messageInput.value);
                    saveStateToLocalStorage(); 
                });
            }
        });

        fontSizeInput.addEventListener('input', () => {
            fontSizeValueSpan.textContent = `${fontSizeInput.value}%`;
            applyCustomizations(1); applyCustomizations(2); applyCustomizations(3);
        });
        
        toggleViewBtn.addEventListener('click', () => toggleView(true));
        hideViewBtn.addEventListener('click', () => toggleView(false));
        if (fullscreenHourBtn) fullscreenHourBtn.addEventListener('click', toggleSimpleHourMode);

        // NOVO: Event Listener para o botão de Enviar Recado
        if (sendQuickMessageBtn) {
            sendQuickMessageBtn.addEventListener('click', sendQuickMessage);
        }

    } else { // Aba de Visualização (Display)
        controlPanel.classList.add('hidden');
        stageView.classList.remove('hidden');
        hideViewBtn.addEventListener('click', () => window.location.reload());
    }
    
    initializeTimers(loaded);
});