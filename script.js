// 8-Bit Virtual Computer Simulator
// Simple CPU: 16 bytes memory (0x00-0x0F), A (acc), B regs, PC, 4KB RAM but show first 32 bytes

class CPU {
    constructor() {
        this.reset();
    }

    reset() {
        this.memory = new Uint8Array(256); // 256 bytes memory
        this.A = 0;
        this.B = 0;
        this.PC = 0;
        this.running = false;
        this.halted = false;
        this.instruction = '';
    }

    loadProgram(program) {
        this.memory.fill(0);
        const lines = program.toUpperCase().split('\n').map(l => l.trim()).filter(l => l);
        let addr = 0;
        for (let line of lines) {
            if (line.match(/^(LOAD|LOADB|STORE|ADD|SUB|JMP|JZ|HALT)$/)) {
                let opcode;
                switch (line.slice(0,4)) {
                    case 'LOAD': opcode = 0x01; break;
                    case 'LOADB': opcode = 0x02; break;
                    case 'STORE': opcode = 0x03; break;
                    case 'ADD': opcode = 0x04; break;
                    case 'SUB': opcode = 0x05; break;
                    case 'JMP': opcode = 0x06; break;
                    case 'JZ': opcode = 0x07; break;
                    case 'HALT': opcode = 0xFF; addr++; break;
                }
                this.memory[addr++] = opcode;
                const arg = line.match(/0x([0-9A-F]{2})/);
                if (arg) {
                    this.memory[addr++] = parseInt(arg[1], 16);
                }
            }
        }
        this.PC = 0;
    }

    step() {
        if (this.halted || this.PC >= 256) return false;

        const opcode = this.memory[this.PC];
        this.PC++;

        switch (opcode) {
            case 0x01: // LOAD A, mem
                this.A = this.memory[this.PC++];
                break;
            case 0x02: // LOAD B, mem
                this.B = this.memory[this.PC++];
                break;
            case 0x03: // STORE A -> mem
                this.memory[this.PC++] = this.A;
                break;
            case 0x04: // ADD B to A
                this.A = (this.A + this.B) & 0xFF;
                break;
            case 0x05: // SUB B from A
                this.A = (this.A - this.B + 256) & 0xFF;
                break;
            case 0x06: // JMP addr
                this.PC = this.memory[this.PC];
                return true; // Don't increment PC again
            case 0x07: // JZ addr (if A==0)
                if (this.A === 0) {
                    this.PC = this.memory[this.PC];
                    return true;
                } else {
                    this.PC++;
                }
                break;
            case 0xFF: // HALT
                this.halted = true;
                break;
            default:
                this.halted = true;
        }
        return true;
    }
}

const cpu = new CPU();
const canvas = document.getElementById('display');
const ctx = canvas.getContext('2d');
const regDisplay = document.getElementById('reg-display');
const memDisplay = document.getElementById('mem-display');
const pcSpan = document.getElementById('pc');
const statusSpan = document.getElementById('status');
const programTextarea = document.getElementById('program');

let intervalId = null;

// Demo program: LOAD 5 to A, LOAD 3 to B, ADD, STORE to 0x10, HALT
programTextarea.value = `LOAD 0x05
LOADB 0x03
ADD
STORE 0x10
HALT`;

// Full keyboard
const keyboardDiv = document.getElementById('keyboard');
const keys = [
    '`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Bksp',
    'Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\',
    'Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', '\'', 'Enter',
    'Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'Del',
    'Shift', 'Ctrl', 'Win', 'Alt', ' ', 'Alt', 'Fn', 'Ctrl'
];
keys.forEach((k, i) => {
    const keyBtn = document.createElement('div');
    keyBtn.className = 'kb-key';
    if (k.length > 1) keyBtn.classList.add('kb-wide');
    if (k === 'Shift' || k === 'Del') keyBtn.classList.add('kb-shift');
    keyBtn.textContent = k;
    keyBtn.addEventListener('click', () => {
        if (k === 'Bksp' || k === 'Del') {
            programTextarea.value = programTextarea.value.slice(0, -1);
        } else if (k === 'Enter') {
            programTextarea.value += '\n';
        } else {
            programTextarea.value += k.toUpperCase();
        }
        programTextarea.focus();
        programTextarea.dispatchEvent(new Event('input', {bubbles: true}));
    });
    keyboardDiv.appendChild(keyBtn);
});

function updateDisplay() {
    // Simple pixel display: show A as pixels
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#00ff00';
    for (let i = 0; i < this.A % 64; i++) {
        ctx.fillRect(i * 6, 10, 5, 20);
    }
    ctx.fillStyle = '#fff';
    ctx.font = '16px Courier New';
    ctx.fillText(`A=${cpu.A.toString(16).padStart(2,'0').toUpperCase()}`, 10, canvas.height - 20);
}

function updateRegisters() {
    regDisplay.textContent = `A: 0x${cpu.A.toString(16).padStart(2,'0').toUpperCase()}  B: 0x${cpu.B.toString(16).padStart(2,'0').toUpperCase()}`;
}

function updateMemory() {
    let memStr = '';
    for (let i = 0; i < 32; i++) {
        memStr += `0x${cpu.memory[i].toString(16).padStart(2,'0').toUpperCase()} `;
        if (i % 8 === 7) memStr += '\n';
    }
    memDisplay.textContent = memStr;
}

function updateUI() {
    pcSpan.textContent = `0x${cpu.PC.toString(16).padStart(2,'0').toUpperCase()}`;
    statusSpan.textContent = cpu.halted ? 'HALTED' : (cpu.running ? 'RUNNING' : 'READY');
    updateDisplay();
    updateRegisters();
    updateMemory();
}

document.getElementById('assemble').addEventListener('click', () => {
    cpu.loadProgram(programTextarea.value);
    updateUI();
});

document.getElementById('reset').addEventListener('click', () => {
    cpu.reset();
    cpu.loadProgram(programTextarea.value);
    updateUI();
});

document.getElementById('run').addEventListener('click', () => {
    cpu.running = true;
    if (intervalId) clearInterval(intervalId);
    intervalId = setInterval(() => {
        if (!cpu.step()) {
            cpu.running = false;
            clearInterval(intervalId);
        }
        updateUI();
    }, 500);
});

document.getElementById('step').addEventListener('click', () => {
    cpu.step();
    updateUI();
});

updateUI(); // Initial

