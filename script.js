'use strict';

document.addEventListener('DOMContentLoaded', () => {
    // Constants
    const MAX_TOTAL_ITEMS = 20;
    const CONFETTI_DURATION_MS = 1500;
    const CONFETTI_FADE_MS = 400;
    const CONFETTI_COUNT_MIN = 60;
    const CONFETTI_COUNT_MAX = 180;
    const CONFETTI_COUNT_DIVISOR = 15; // larger = fewer particles
    const CONFETTI_SPAWN_Y_OFFSET = 20;
    const CONFETTI_SPAWN_Y_RANGE = 40;
    const CONFETTI_RADIUS_MIN = 2;
    const CONFETTI_RADIUS_RANGE = 4;
    const CONFETTI_VX_SCALE = 6;
    const CONFETTI_VY_MIN = 4;
    const CONFETTI_VY_RANGE = 4;
    const CONFETTI_GRAVITY_MIN = 0.12;
    const CONFETTI_GRAVITY_RANGE = 0.08;
    const CONFETTI_SPIN_DELTA = 0.1;
    const CONFETTI_EDGE_WRAP_MARGIN = 20;
    // Auto-scroll while dragging
    const DRAG_SCROLL_EDGE_THRESHOLD_PX = 60;
    const DRAG_SCROLL_SPEED_PX = 16;
    // Rotating encouragements
    const ENCOURAGEMENTS = [
        'Nice move! Keep going! ✨',
        'Great! Try the next one! 🚀',
        'You got it! Next item! 👍',
        'Sweet! Keep dividing! 🎯',
        'Awesome! Place another! ⭐'
    ];
    let encouragementIndex = 0;
    const nextEncouragement = () => ENCOURAGEMENTS[encouragementIndex++ % ENCOURAGEMENTS.length];
    
    // Minimal actions UI under the message
    let messageActionsDiv = null;
    let messageExplainDiv = null;
    function clearExplain() {
        if (messageExplainDiv) {
            messageExplainDiv.remove();
            messageExplainDiv = null;
        }
    }
    function clearActions() {
        if (messageActionsDiv) {
            messageActionsDiv.remove();
            messageActionsDiv = null;
        }
    }
    function showActions(actions) {
        clearActions();
        if (!messageDiv || !Array.isArray(actions) || actions.length === 0) return;
        messageActionsDiv = document.createElement('div');
        messageActionsDiv.className = 'message-actions';
        actions.forEach(a => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = a.label;
            btn.className = 'btn-secondary';
            btn.setAttribute('aria-label', a.label);
            btn.addEventListener('click', a.onClick);
            messageActionsDiv.appendChild(btn);
        });
        // Place actions after the explanation if it exists; otherwise after the message
        if (messageExplainDiv && messageExplainDiv.isConnected) {
            messageExplainDiv.insertAdjacentElement('afterend', messageActionsDiv);
        } else {
            messageDiv.insertAdjacentElement('afterend', messageActionsDiv);
        }
    }
    const totalItemsInput = document.getElementById('totalItems');
    const divisorInput = document.getElementById('divisor');
    const startBtn = document.getElementById('startBtn');
    const sourceArea = document.getElementById('sourceArea');
    const gameArea = document.getElementById('gameArea');
    const itemsContainer = document.getElementById('items');
    const targetAreasContainer = document.getElementById('targetAreas');
    const remainderArea = document.getElementById('remainderArea');
    const remainderItems = document.getElementById('remainderItems');
    const remainderHeader = document.getElementById('remainderHeader');
    const messageDiv = document.getElementById('message');
    const messageSetupDiv = document.getElementById('messageSetup');
    const controlsDiv = document.getElementById('controls');
    const gameControlsDiv = document.getElementById('gameControls');
    const newGameBtn = document.getElementById('newGameBtn');
    const showHintsCheckbox = document.getElementById('showHints');
    const predictionSection = document.getElementById('predictionSection');
    const totalNumberSpan = document.getElementById('totalNumber');
    const guessOddBtn = document.getElementById('guessOdd');
    const guessEvenBtn = document.getElementById('guessEven');
    const predictionDisplay = document.getElementById('predictionDisplay');
    const userPredictionText = document.getElementById('userPredictionText');
    const predictionDisplayGame = document.getElementById('predictionDisplayGame');
    const userPredictionTextGame = document.getElementById('userPredictionTextGame');
    
    
    let items = [];
    let targetItemsCount = [];
    let itemsPerTarget = 0;
    let remainderCount = 0;
    let remainderItemsCount = 0;
    let isOddsEvensMode = false;
    let userPrediction = null; // 'odd' or 'even'
    
    // Helpers
    const pluralize = (count, singular, pluralSuffix = 's') => `${count} ${singular}${count === 1 ? '' : pluralSuffix}`;
    const groupHeaderText = (i, itemsPerTarget, showHints, isOddsEvens) => {
        const base = isOddsEvens ? (i === 0 ? 'Group 1' : 'Group 2') : `Group ${i + 1}`;
        return showHints ? `${base} (${pluralize(itemsPerTarget, 'item')})` : base;
    };

    // Initialize the game
    // Sync HTML max with constant
    totalItemsInput.setAttribute('max', String(MAX_TOTAL_ITEMS));
    startBtn.addEventListener('click', handleStartGame);
    newGameBtn.addEventListener('click', showControls);
    guessOddBtn.addEventListener('click', () => makePrediction('odd'));
    guessEvenBtn.addEventListener('click', () => makePrediction('even'));
    
    // Auto-scroll the page while dragging items
    function handleGlobalDragOver(e) {
        const y = e.clientY;
        const viewportHeight = window.innerHeight;
        if (y > viewportHeight - DRAG_SCROLL_EDGE_THRESHOLD_PX) {
            window.scrollBy(0, DRAG_SCROLL_SPEED_PX);
        } else if (y < DRAG_SCROLL_EDGE_THRESHOLD_PX) {
            window.scrollBy(0, -DRAG_SCROLL_SPEED_PX);
        }
    }
    document.addEventListener('dragover', handleGlobalDragOver, { passive: true });
    
    function handleStartGame() {
        const totalItems = parseInt(totalItemsInput.value, 10) || 0;
        const divisor = parseInt(divisorInput.value, 10) || 1;
        
        // Check if this should be odds/evens prediction mode
        // Validate before showing prediction choice
        if (totalItems <= 0 || divisor <= 0) {
            showSetupMessage('Pick numbers bigger than 0.', 'error');
            return;
        }
        if (totalItems > MAX_TOTAL_ITEMS) {
            showSetupMessage(`Up to ${MAX_TOTAL_ITEMS} items, please.`, 'error');
            totalItemsInput.value = MAX_TOTAL_ITEMS;
            return;
        }
        if (divisor > totalItems) {
            showSetupMessage('Too many groups! Pick a smaller number.', 'error');
            return;
        }

        if (divisor === 2) {
            // Show prediction section
            totalNumberSpan.textContent = totalItems;
            // Clear any previous message so old errors don't linger while choosing prediction
            clearSetupMessage();
            predictionSection.style.display = 'block';
            startBtn.style.display = 'none';
        } else {
            clearSetupMessage();
            startGame();
        }
    }
    
    // Lightweight confetti effect that doesn't interfere with gameplay
    function triggerConfetti() {
        const duration = CONFETTI_DURATION_MS; // ms
        const endTime = performance.now() + duration;
        const canvas = document.createElement('canvas');
        canvas.className = 'confetti-canvas';
        document.body.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        const resize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        };
        resize();
        const onResize = () => resize();
        window.addEventListener('resize', onResize);

        const colors = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6', '#e67e22'];
        const count = Math.min(CONFETTI_COUNT_MAX, Math.max(CONFETTI_COUNT_MIN, Math.floor((window.innerWidth + window.innerHeight) / CONFETTI_COUNT_DIVISOR)));
        const particles = Array.from({ length: count }, () => ({
            x: Math.random() * canvas.width,
            y: -CONFETTI_SPAWN_Y_OFFSET - Math.random() * CONFETTI_SPAWN_Y_RANGE,
            r: CONFETTI_RADIUS_MIN + Math.random() * CONFETTI_RADIUS_RANGE,
            vx: (Math.random() - 0.5) * CONFETTI_VX_SCALE,
            vy: CONFETTI_VY_MIN + Math.random() * CONFETTI_VY_RANGE,
            g: CONFETTI_GRAVITY_MIN + Math.random() * CONFETTI_GRAVITY_RANGE,
            a: 1,
            spin: Math.random() * Math.PI,
            color: colors[Math.floor(Math.random() * colors.length)],
        }));

        function draw() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            particles.forEach(p => {
                p.vy += p.g;
                p.x += p.vx;
                p.y += p.vy;
                p.spin += CONFETTI_SPIN_DELTA;
                // fade near the end
                const remaining = endTime - performance.now();
                if (remaining < CONFETTI_FADE_MS) p.a = Math.max(0, remaining / CONFETTI_FADE_MS);

                // wrap horizontally for nicer spread
                if (p.x < -CONFETTI_EDGE_WRAP_MARGIN) p.x = canvas.width + CONFETTI_EDGE_WRAP_MARGIN;
                if (p.x > canvas.width + CONFETTI_EDGE_WRAP_MARGIN) p.x = -CONFETTI_EDGE_WRAP_MARGIN;

                ctx.save();
                ctx.globalAlpha = p.a;
                ctx.translate(p.x, p.y);
                ctx.rotate(p.spin);
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
                ctx.restore();
            });
        }

        function frame() {
            const now = performance.now();
            draw();
            if (now < endTime) {
                requestAnimationFrame(frame);
            } else {
                // cleanup
                window.removeEventListener('resize', onResize);
                canvas.remove();
            }
        }
        requestAnimationFrame(frame);
    }

    function makePrediction(prediction) {
        userPrediction = prediction;
        predictionSection.style.display = 'none';
        
        // Show the prediction display immediately and keep it visible
        userPredictionText.textContent = prediction;
        predictionDisplay.style.display = 'block';
        
        // Clear any old error/info message when a choice is made
        clearMessage();

        startBtn.style.display = 'inline-block';
        startGame();
    }
    
    function startGame() {
        const totalItems = parseInt(totalItemsInput.value, 10) || 0;
        const divisor = parseInt(divisorInput.value, 10) || 1;
        
        // Store prediction before reset
        const savedPrediction = userPrediction;
        
        // Check if this is odds/evens mode (divide by 2)
        isOddsEvensMode = (divisor === 2);
        
        // Reset the game
        resetGame();
        
        // Restore prediction and display AFTER reset
        userPrediction = savedPrediction;
        if (savedPrediction && isOddsEvensMode) {
            userPredictionText.textContent = savedPrediction;
            predictionDisplay.style.display = 'block';
        }
        
        // Assume validation was already handled in handleStartGame().
        // Keep silent guards to prevent proceeding if state becomes invalid.
        if (totalItems <= 0 || divisor <= 0) {
            return;
        }
        if (totalItems > MAX_TOTAL_ITEMS) {
            totalItemsInput.value = MAX_TOTAL_ITEMS;
            return;
        }
        if (divisor > totalItems) {
            return;
        }
        
        // Calculate items per target (using integer division) for both modes
        itemsPerTarget = Math.floor(totalItems / divisor);
        remainderCount = totalItems % divisor;
        remainderItemsCount = 0;
        
        // Create items
        for (let i = 0; i < totalItems; i++) {
            const item = createItem(i + 1);
            items.push(item);
            itemsContainer.appendChild(item);
        }
        
        // Create target areas
        targetAreasContainer.innerHTML = '';
        targetItemsCount = [];
        
        // Create target areas (always use regular division logic)
        for (let i = 0; i < divisor; i++) {
            const targetArea = document.createElement('div');
            targetArea.className = 'target-area';
            
            const showHints = showHintsCheckbox.checked;
            const headerText = groupHeaderText(i, itemsPerTarget, showHints, isOddsEvensMode);
            targetArea.innerHTML = `<h3>${headerText}</h3><div class="items-container" data-target-index="${i}"></div>`;
            
            targetAreasContainer.appendChild(targetArea);
            targetItemsCount[i] = 0;
            
            // Make target area a drop zone
            const dropZone = targetArea.querySelector('.items-container');
            // ARIA: mark as list, label per group
            dropZone.setAttribute('role', 'list');
            dropZone.setAttribute('aria-label', isOddsEvensMode ? `Items in Group ${i + 1}` : `Items in Group ${i + 1}`);
            setupDropZone(dropZone, i);
            // Also allow dropping on the header/whole card by wiring the parent container
            setupDropZone(targetArea, i);
            const headerEl = targetArea.querySelector('h3');
            if (headerEl) setupDropZone(headerEl, i);
        }
        
        // Show/hide remainder area
        if (remainderCount > 0) {
            remainderArea.style.display = 'block';
            remainderItems.innerHTML = '';
            
            // Update remainder header with hints if enabled
            const showHints = showHintsCheckbox.checked;
            if (showHints) {
                remainderHeader.textContent = `Remainder (${pluralize(remainderCount, 'item')})`;
            } else {
                remainderHeader.textContent = 'Remainder';
            }
            
            // ARIA for remainder container
            remainderItems.setAttribute('role', 'list');
            remainderItems.setAttribute('aria-label', 'Remainder items');
            remainderItems.setAttribute('aria-labelledby', 'remainderHeader');
            setupDropZone(remainderItems, 'remainder');
        } else {
            remainderArea.style.display = 'none';
        }
        
        // ARIA roles/labels for containers
        targetAreasContainer.setAttribute('role', 'region');
        targetAreasContainer.setAttribute('aria-label', 'Target groups');
        itemsContainer.setAttribute('role', 'list');
        itemsContainer.setAttribute('aria-label', 'Source items');

        // Make source area a drop zone
        setupDropZone(itemsContainer, 'source');
        
        // Enable drag for all items
        setupDragAndDrop();
        
        // Hide controls and show game area, game controls and source area
        controlsDiv.style.display = 'none';
        gameControlsDiv.style.display = 'block';
        gameArea.style.display = 'block';
        sourceArea.style.display = 'block';
        
        // Show prediction display in game controls area for odds/evens mode
        if (isOddsEvensMode && userPrediction) {
            userPredictionTextGame.textContent = userPrediction;
            predictionDisplayGame.style.display = 'block';
        }
        
        const showHints = showHintsCheckbox.checked;
        let instructions;
        
        if (isOddsEvensMode) {
            const predictionText = userPrediction || 'unknown';
            if (showHints) {
                instructions = `🎯 You guessed ${predictionText}. Put ${pluralize(itemsPerTarget, 'item')} in each group.`;
            } else {
                instructions = `🎯 Make the groups equal to check your guess.`;
            }
        } else {
            if (showHints) {
                instructions = `🧮 Put ${pluralize(itemsPerTarget, 'item')} in each group. Ready, set, go! 🏃‍♂️`;
                if (remainderCount > 0) {
                    instructions += ` Put leftovers in the remainder box.`;
                }
            } else {
                instructions = `Drag items into the groups. Let’s go! 🚀`;
                if (remainderCount > 0) {
                    instructions += ` Put leftovers in the remainder box.`;
                }
            }
        }
        
        showMessage(instructions, 'info');
    }
    
    function createItem(number) {
        const item = document.createElement('div');
        item.className = 'item';
        item.draggable = true;
        item.dataset.itemId = number;
        item.dataset.origin = 'source';
        return item;
    }
    
    function setupDragAndDrop() {
        const draggableItems = document.querySelectorAll('.item');
        
        draggableItems.forEach(item => {
            item.addEventListener('dragstart', handleDragStart);
            item.addEventListener('dragend', handleDragEnd);
        });
    }
    
    function handleDragStart(e) {
        e.target.classList.add('dragging');
        e.dataTransfer.setData('text/plain', e.target.dataset.itemId);
        e.dataTransfer.effectAllowed = 'move';
        
        // Show encouraging message when starting to drag from source
        if (e.target.dataset.origin === 'source') {
            if (remainderCount > 0) {
                showMessage('Make the groups equal. Put leftovers in the remainder box.', 'info');
            } else {
                showMessage('Make the groups equal.', 'info');
            }
        }
    }
    
    function handleDragEnd(e) {
        e.target.classList.remove('dragging');
    }
    
    function setupDropZone(dropZone, targetIndex) {
        // Some browsers require dragenter + dragover to reliably allow drop
        dropZone.addEventListener('dragenter', e => {
            e.preventDefault();
        });
        dropZone.addEventListener('dragover', e => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
        });
        
        dropZone.addEventListener('drop', e => {
            e.preventDefault();
            const itemId = e.dataTransfer.getData('text/plain');
            const item = document.querySelector(`.item[data-item-id="${itemId}"]`);
            // Resolve the actual destination container so drops on headers go into the group's items container
            let destContainer = null;
            if (targetIndex === 'source') {
                destContainer = itemsContainer;
            } else if (targetIndex === 'remainder') {
                destContainer = remainderItems;
            } else if (typeof targetIndex === 'number') {
                const targetAreaEl = e.currentTarget.classList.contains('target-area')
                    ? e.currentTarget
                    : e.currentTarget.closest('.target-area');
                destContainer = (targetAreaEl && targetAreaEl.querySelector('.items-container')) || e.currentTarget;
            } else {
                destContainer = e.currentTarget;
            }
            
            if (!item) return;
            
            const previousOrigin = item.dataset.origin;
            
            // Use regular division logic for both modes
            if (targetIndex !== 'source' && targetIndex !== 'remainder') {
                // Check if target area is full (account for moving within same target)
                const effectiveCount = targetItemsCount[targetIndex] - (previousOrigin === String(targetIndex) ? 1 : 0);
                if (effectiveCount >= itemsPerTarget) {
                    let message = 'This group is full. Try another group';
                    if (remainderCount > 0) {
                        message += '. Put leftovers in the remainder box';
                    }
                    message += '.';
                    showMessage(message, 'error');
                    // Item will return to source: adjust counts to remove it from its previous container
                    if (previousOrigin === 'remainder') {
                        remainderItemsCount--;
                    } else if (previousOrigin !== 'source') {
                        const prevIndex = parseInt(previousOrigin, 10);
                        if (!isNaN(prevIndex)) targetItemsCount[prevIndex]--;
                    }
                    animateReturnToSource(item);
                    return;
                }
                
                // Update counts based on previous location
                if (previousOrigin !== 'source' && previousOrigin !== 'remainder') {
                    targetItemsCount[parseInt(previousOrigin, 10)]--;
                } else if (previousOrigin === 'remainder') {
                    remainderItemsCount--;
                }
                
                // Update to new target area
                item.dataset.origin = targetIndex;
                // Update target count
                targetItemsCount[targetIndex]++;
                
            } else if (targetIndex === 'remainder') {
                // First check if remainder area can accept the item without mutating counts
                const effectiveRemainderCount = remainderItemsCount + (previousOrigin === 'remainder' ? 0 : 1);
                if (effectiveRemainderCount > remainderCount) {
                    showMessage('Oops! The remainder box is full. Fill the groups first.', 'error');
                    // Item will return to source: adjust counts to remove it from its previous container
                    if (previousOrigin === 'remainder') {
                        remainderItemsCount--;
                    } else if (previousOrigin !== 'source') {
                        const prevIndex = parseInt(previousOrigin, 10);
                        if (!isNaN(prevIndex)) targetItemsCount[prevIndex]--;
                    }
                    animateReturnToSource(item);
                    return;
                }

                // Capacity is OK: now adjust counts from previous container and increment remainder
                if (previousOrigin !== 'source' && previousOrigin !== 'remainder') {
                    targetItemsCount[parseInt(previousOrigin, 10)]--;
                } else if (previousOrigin === 'remainder') {
                    // Moving within remainder shouldn't change capacity; no decrement
                }
                if (previousOrigin !== 'remainder') remainderItemsCount++;

                // Update to new remainder area
                item.dataset.origin = 'remainder';
                
            } else if (targetIndex === 'source') {
                // Moving back to source
                if (previousOrigin !== 'source' && previousOrigin !== 'remainder') {
                    targetItemsCount[parseInt(previousOrigin, 10)]--;
                } else if (previousOrigin === 'remainder') {
                    remainderItemsCount--;
                }
                
                item.dataset.origin = 'source';
            }
            
            // Move the item to the resolved destination container
            destContainer.appendChild(item);
            
            // Light encouragement after each valid drop (will be overridden by success messages if completed)
            showMessage(nextEncouragement(), 'info');
            
            // Check if all items are in place
            checkCompletion();
        });
    }

    function checkCompletion() {
        const allItemsPlaced = items.every(item => {
            const itemElement = document.querySelector(`.item[data-item-id="${item.dataset.itemId}"]`);
            return itemElement && itemElement.parentElement !== itemsContainer;
        });

        if (!allItemsPlaced) return;

        if (isOddsEvensMode) {
            // Check if items are divided equally and compare with prediction
            const allTargetsFilled = targetItemsCount.every(count => count === itemsPerTarget);
            const remainderFilled = remainderItemsCount === remainderCount;
            
            if (allTargetsFilled && remainderFilled && allItemsPlaced) {
                const totalItems = parseInt(totalItemsInput.value, 10);
                const actualIsOdd = totalItems % 2 === 1;
                const actualType = actualIsOdd ? 'odd' : 'even';
                const predictionCorrect = userPrediction === actualType;
                
                let successMessage;
                if (predictionCorrect) {
                    if (remainderCount > 0) {
                        successMessage = `🎉 Correct! ${totalItems} is ${actualType}. There are ${pluralize(remainderCount, 'leftover')}.`;
                    } else {
                        const currentDivisor = parseInt(divisorInput.value, 10);
                        successMessage = `🎉 Correct! ${totalItems} is ${actualType}. It splits into ${currentDivisor} equal groups.`;
                    }
                } else {
                    if (remainderCount > 0) {
                        successMessage = `Good try! ${totalItems} is actually ${actualType}. There are ${pluralize(remainderCount, 'leftover')}.`;
                    } else {
                        const currentDivisor = parseInt(divisorInput.value, 10);
                        successMessage = `Good try! ${totalItems} is actually ${actualType}. It splits into ${currentDivisor} equal groups.`;
                    }
                }
                showMessage(successMessage, predictionCorrect ? 'success' : 'warning');
                clearActions();
                clearExplain();
                if (!predictionCorrect) {
                    // Explain why and offer quick actions
                    const leftoverText = remainderCount > 0 ? 'one leftover means the number is odd' : 'no leftovers means the number is even';
                    const explain = document.createElement('div');
                    explain.className = 'message-explain';
                    explain.textContent = `Why? When you make 2 equal groups, ${leftoverText}.`;
                    messageDiv.insertAdjacentElement('afterend', explain);
                    messageExplainDiv = explain;

                    const tryAgain = () => {
                        // Show controls so prediction choices are visible, keep same numbers
                        showControls();
                        predictionSection.style.display = 'block';
                        startBtn.style.display = 'none';
                        totalNumberSpan.textContent = parseInt(totalItemsInput.value, 10) || 0;
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    };
                    const newNumbers = () => {
                        showControls();
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    };
                    showActions([
                        { label: 'Try again', onClick: tryAgain },
                        { label: 'New numbers', onClick: newNumbers },
                    ]);
                }
                if (predictionCorrect) {
                    triggerConfetti();
                }
            }
        } else {
            // Regular division mode
            const allTargetsFilled = targetItemsCount.every(count => count === itemsPerTarget);
            const remainderFilled = remainderItemsCount === remainderCount;
            
            if (allTargetsFilled && remainderFilled && allItemsPlaced) {
                if (remainderCount > 0) {
                    showMessage(`🎉 Great job! You divided the items. ${pluralize(remainderCount, 'leftover item')} in the remainder box.`, 'success');
                } else {
                    showMessage(`🎉 Great job! You divided the items equally.`, 'success');
                }
                // Celebrate success in regular mode too
                triggerConfetti();
            }
        }
    }
    
    function showMessage(message, type) {
        messageDiv.textContent = message;
        messageDiv.className = 'message ' + (type || '');
        clearActions();
        clearExplain();
    }
    function clearMessage() {
        messageDiv.textContent = '';
        messageDiv.className = 'message';
        clearActions();
        clearExplain();
    }
    function showSetupMessage(message, type) {
        if (!messageSetupDiv) return;
        messageSetupDiv.textContent = message;
        messageSetupDiv.className = 'message ' + (type || '');
    }
    function clearSetupMessage() {
        if (!messageSetupDiv) return;
        messageSetupDiv.textContent = '';
        messageSetupDiv.className = 'message';
    }
    
    function showControls() {
        // Show controls and hide game controls and game area
        controlsDiv.style.display = 'block';
        gameControlsDiv.style.display = 'none';
        if (gameArea) gameArea.style.display = 'none';
        
        // Reset the game and clear prediction
        userPrediction = null;
        resetGame();
    }
    
    function animateReturnToSource(item) {
        // Simply move item back to source without altering counts.
        // Counts must be adjusted by the drop handlers only to avoid double-decrements on invalid drops.
        item.dataset.origin = 'source';
        itemsContainer.appendChild(item);
    }
    
    function resetGame() {
        // Clear all items and targets
        itemsContainer.innerHTML = '';
        targetAreasContainer.innerHTML = '';
        remainderItems.innerHTML = '';
        remainderArea.style.display = 'none';
        sourceArea.style.display = 'none';
        if (gameArea) gameArea.style.display = 'none';
        predictionSection.style.display = 'none';
        predictionDisplay.style.display = 'none';
        predictionDisplayGame.style.display = 'none';
        startBtn.style.display = 'inline-block';
        items = [];
        targetItemsCount = [];
        remainderItemsCount = 0;
        // Don't reset userPrediction here - it's handled in startGame
        clearMessage();
        clearSetupMessage();
    }

    // (Removed unused live validation hooks for release)
});
