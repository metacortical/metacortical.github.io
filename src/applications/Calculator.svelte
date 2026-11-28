<script>
    let display = $state('0');
    let storedValue = null;
    let operator = null;
    let waitingForOperand = false;

    function inputDigit(digit) {
        if (waitingForOperand || display === '0') {
            display = digit;
            waitingForOperand = false;
        } else if (display.length < 12) {
            display += digit;
        }
    }

    function inputDecimal() {
        if (waitingForOperand) {
            display = '0.';
            waitingForOperand = false;
        } else if (!display.includes('.') && display.length < 12) {
            display += '.';
        }
    }

    function calculate() {
        if (operator === null || waitingForOperand) return;

        const value = Number(display);
        let result;

        switch (operator) {
            case '+':
                result = storedValue + value;
                break;
            case '−':
                result = storedValue - value;
                break;
            case '×':
                result = storedValue * value;
                break;
            case '÷':
                result = storedValue / value;
                break;
        }

        display = Number.isFinite(result)
            ? String(Number(result.toPrecision(12)))
            : 'Error';

        storedValue = null;
        operator = null;
        waitingForOperand = true;
    }

    function selectOperator(nextOperator) {
        if (operator !== null && !waitingForOperand) {
            calculate();
        }

        if (display === 'Error') return;

        storedValue = Number(display);
        operator = nextOperator;
        waitingForOperand = true;
    }

    function clear() {
        display = '0';
        storedValue = null;
        operator = null;
        waitingForOperand = false;
    }

    function backspace() {
        if (waitingForOperand) return;

        display = display.slice(0, -1);

        if (display === '' || display === '-') {
            display = '0';
        }
    }

    function handleButton(button) {
        if ('0123456789'.includes(button)) {
            inputDigit(button);
        } else if (button === '.') {
            inputDecimal();
        } else if ('+−×÷'.includes(button)) {
            selectOperator(button);
        } else if (button === '=') {
            calculate();
        } else if (button === 'C') {
            clear();
        } else if (button === '⌫') {
            backspace();
        }
    }

    const buttons = [
        'C', '⌫', '÷', '×',
        '7', '8', '9', '−',
        '4', '5', '6', '+',
        '1', '2', '3', '=',
        '0', '.'
    ];
</script>

<div class="space-y-3">

    <div
        class="overflow-x-auto whitespace-nowrap rounded-lg border border-slate-600 bg-slate-950 p-4 text-right font-mono text-2xl text-slate-100"
        aria-label="Calculator display"
    >
        {display}
    </div>

    <div class="grid grid-cols-4 gap-2">

        {#each buttons as button}
            <button
                type="button"
                onclick={() => handleButton(button)}                
				class="h-11 touch-manipulation cursor-pointer rounded-md font-medium text-white hover:brightness-125 active:brightness-90"
                class:col-span-3={button === '0'}
                class:bg-blue-600={button === '='}
                class:bg-slate-600={'C⌫÷×−+'.includes(button)}
                class:bg-slate-700={'0123456789.'.includes(button)}
            >
                {button}
            </button>
        {/each}

    </div>

    <p class="text-center text-xs opacity-60">
        Standard Calculator
    </p>

</div>