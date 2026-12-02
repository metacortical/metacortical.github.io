export const ROWS = 100;
export const COLS = 26;
export const MAX_BYTES = 1024 * 1024;
export const MAX_CELL_LENGTH = 2048;
export const MAX_FORMULA_LENGTH = 512;

const NUMBER_PATTERN =
    /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

class FormulaError extends Error {
    constructor(code) {
        super(code);
        this.code = code;
    }
}

function fail(code) {
    throw new FormulaError(code);
}

function normalizeError(error) {
    return error instanceof FormulaError
        ? error
        : new FormulaError('#ERROR!');
}

export function address(row, col) {
    return `${String.fromCharCode(65 + col)}${row + 1}`;
}

export function coordinates(reference) {
    const match = /^([A-Z])([1-9]\d*)$/i.exec(reference);

    if (!match) {
        fail('#REF!');
    }

    const row = Number(match[2]) - 1;
    const col = match[1].toUpperCase().charCodeAt(0) - 65;

    if (
        row < 0 ||
        row >= ROWS ||
        col < 0 ||
        col >= COLS
    ) {
        fail('#REF!');
    }

    return { row, col };
}

export function rangeAddresses(reference) {
    const parts = reference.trim().toUpperCase().split(':');

    if (parts.length > 2) {
        fail('#REF!');
    }

    const first = coordinates(parts[0]);
    const last = coordinates(parts[1] ?? parts[0]);

    const result = [];

    for (
        let row = Math.min(first.row, last.row);
        row <= Math.max(first.row, last.row);
        row++
    ) {
        for (
            let col = Math.min(first.col, last.col);
            col <= Math.max(first.col, last.col);
            col++
        ) {
            result.push(address(row, col));
        }
    }

    return result;
}

function finite(value) {
    if (!Number.isFinite(value)) {
        fail('#NUM!');
    }

    return value;
}

function numeric(value) {
    if (value === null) return 0;

    if (typeof value !== 'number') {
        fail('#VALUE!');
    }

    return finite(value);
}

function literalValue(raw) {
    if (raw === '') return null;

    if (raw.startsWith("'")) {
        return raw.slice(1);
    }

    if (NUMBER_PATTERN.test(raw.trim())) {
        return finite(Number(raw));
    }

    return raw;
}

// Tokenization

function tokenize(source) {
    const input = source.trim();
    const pattern =
        /\s*(?:(\d+(?:\.\d*)?|\.\d+)([eE][+-]?\d+)?|([A-Za-z_][A-Za-z_0-9]*)|([+\-*/^(),:]))/y;

    const tokens = [];
    let position = 0;

    while (position < input.length) {
        pattern.lastIndex = position;

        const match = pattern.exec(input);

        if (!match) {
            fail('#ERROR!');
        }

        if (match[1] !== undefined) {
            tokens.push({
                type: 'number',
                value: finite(
                    Number(match[1] + (match[2] ?? ''))
                )
            });
        } else if (match[3] !== undefined) {
            tokens.push({
                type: 'identifier',
                value: match[3].toUpperCase()
            });
        } else {
            tokens.push({
                type: match[4],
                value: match[4]
            });
        }

        position = pattern.lastIndex;
    }

    tokens.push({ type: 'end' });

    return tokens;
}

// Recursive-descent formula parser.
// Produces a syntax tree without executing source code.

function parseFormula(source) {
    if (source.length > MAX_FORMULA_LENGTH) {
        fail('#ERROR!');
    }

    const tokens = tokenize(source);
    let position = 0;

    function peek() {
        return tokens[position];
    }

    function accept(type) {
        if (peek()?.type !== type) return false;

        position++;
        return true;
    }

    function expect(type) {
        if (!accept(type)) {
            fail('#ERROR!');
        }
    }

    function expression() {
        let node = product();

        while (
            peek().type === '+' ||
            peek().type === '-'
        ) {
            const operator = tokens[position++].type;

            node = {
                kind: 'binary',
                operator,
                left: node,
                right: product()
            };
        }

        return node;
    }

    function product() {
        let node = unary();

        while (
            peek().type === '*' ||
            peek().type === '/'
        ) {
            const operator = tokens[position++].type;

            node = {
                kind: 'binary',
                operator,
                left: node,
                right: unary()
            };
        }

        return node;
    }

    function unary() {
        if (
            peek().type === '+' ||
            peek().type === '-'
        ) {
            return {
                kind: 'unary',
                operator: tokens[position++].type,
                operand: unary()
            };
        }

        return power();
    }

    function power() {
        const node = primary();

        if (accept('^')) {
            return {
                kind: 'binary',
                operator: '^',
                left: node,
                right: unary()
            };
        }

        return node;
    }

    function primary() {
        const token = peek();

        if (accept('number')) {
            return {
                kind: 'number',
                value: token.value
            };
        }

        if (accept('(')) {
            const node = expression();

            expect(')');

            return node;
        }

        if (accept('identifier')) {
            const name = token.value;

            if (accept('(')) {
                const args = [];

                if (!accept(')')) {
                    do {
                        args.push(expression());
                    } while (accept(','));

                    expect(')');
                }

                return {
                    kind: 'function',
                    name,
                    args
                };
            }

            if (!/^[A-Z]+\d+$/.test(name)) {
                fail('#NAME?');
            }

            coordinates(name);

            if (accept(':')) {
                const last = peek();

                expect('identifier');

                return {
                    kind: 'range',
                    references: rangeAddresses(
                        `${name}:${last.value}`
                    )
                };
            }

            return {
                kind: 'reference',
                reference: name
            };
        }

        fail('#ERROR!');
    }

    const result = expression();

    expect('end');

    return result;
}

// Dependency identification

function dependencies(node, result = new Set()) {
    switch (node.kind) {
        case 'reference':
            result.add(node.reference);
            break;

        case 'range':
            for (const reference of node.references) {
                result.add(reference);
            }
            break;

        case 'binary':
            dependencies(node.left, result);
            dependencies(node.right, result);
            break;

        case 'unary':
            dependencies(node.operand, result);
            break;

        case 'function':
            for (const argument of node.args) {
                dependencies(argument, result);
            }
            break;
    }

    return result;
}

// Built-in mathematical functions

function callFunction(name, args) {
    const aggregateFunctions = [
        'SUM',
        'AVERAGE',
        'MIN',
        'MAX',
        'COUNT'
    ];

    if (aggregateFunctions.includes(name)) {
        const values = args
            .flat()
            .filter(value => typeof value === 'number');

        switch (name) {
            case 'SUM':
                return finite(
                    values.reduce((sum, value) => sum + value, 0)
                );

            case 'AVERAGE':
                if (!values.length) fail('#DIV/0!');

                return finite(
                    values.reduce(
                        (sum, value) => sum + value,
                        0
                    ) / values.length
                );

            case 'MIN':
                return values.length
                    ? Math.min(...values)
                    : 0;

            case 'MAX':
                return values.length
                    ? Math.max(...values)
                    : 0;

            case 'COUNT':
                return values.length;
        }
    }

    if (name === 'ABS' || name === 'SQRT') {
        if (args.length !== 1) {
            fail('#VALUE!');
        }

        const value = numeric(args[0]);

        return finite(
            name === 'ABS'
                ? Math.abs(value)
                : Math.sqrt(value)
        );
    }

    if (name === 'ROUND') {
        if (args.length !== 2) {
            fail('#VALUE!');
        }

        const value = numeric(args[0]);
        const digits = numeric(args[1]);

        if (
            !Number.isInteger(digits) ||
            digits < -12 ||
            digits > 12
        ) {
            fail('#NUM!');
        }

        const factor = 10 ** digits;

        return finite(
            Math.sign(value) *
            Math.round(Math.abs(value) * factor) /
            factor
        );
    }

    fail('#NAME?');
}

// Syntax tree evaluation

function evaluate(node, readCell) {
    switch (node.kind) {
        case 'number':
            return node.value;

        case 'reference':
            return readCell(node.reference);

        case 'range':
            return node.references.map(readCell);

        case 'unary': {
            const value = numeric(
                evaluate(node.operand, readCell)
            );

            return node.operator === '-'
                ? -value
                : value;
        }

        case 'binary': {
            const left = numeric(
                evaluate(node.left, readCell)
            );

            const right = numeric(
                evaluate(node.right, readCell)
            );

            switch (node.operator) {
                case '+':
                    return finite(left + right);

                case '-':
                    return finite(left - right);

                case '*':
                    return finite(left * right);

                case '/':
                    if (right === 0) fail('#DIV/0!');

                    return finite(left / right);

                case '^':
                    return finite(left ** right);
            }

            break;
        }

        case 'function':
            return callFunction(
                node.name,
                node.args.map(
                    argument => evaluate(argument, readCell)
                )
            );
    }

    fail('#ERROR!');
}

// Worksheet calculation.
// Resolve cell dependencies iteratively to avoid deep
// JavaScript recursion across chains of cell references.

export function calculate(cells) {
    const values = new Map();
    const formulas = new Map();

    for (const [reference, cell] of Object.entries(cells)) {
        const raw = cell.raw ?? '';

        try {
            if (raw.startsWith('=')) {
                const tree = parseFormula(raw.slice(1));

                formulas.set(reference, {
                    tree,
                    dependencies: [...dependencies(tree)]
                });
            } else {
                values.set(reference, literalValue(raw));
            }
        } catch (error) {
            values.set(reference, normalizeError(error));
        }
    }

    function readCell(reference) {
        const value = values.get(reference) ?? null;

        if (value instanceof FormulaError) {
            throw value;
        }

        return value;
    }

    for (const reference of formulas.keys()) {
        if (values.has(reference)) continue;

        const active = new Set([reference]);

        const stack = [
            { reference, next: 0 }
        ];

        while (stack.length) {
            const frame = stack[stack.length - 1];
            const formula = formulas.get(frame.reference);

            if (
                !values.has(frame.reference) &&
                frame.next < formula.dependencies.length
            ) {
                const dependency =
                    formula.dependencies[frame.next++];

                if (values.has(dependency)) continue;

                if (active.has(dependency)) {
                    values.set(
                        dependency,
                        new FormulaError('#CYCLE!')
                    );
                } else if (formulas.has(dependency)) {
                    active.add(dependency);

                    stack.push({
                        reference: dependency,
                        next: 0
                    });
                }

                continue;
            }

            if (!values.has(frame.reference)) {
                try {
                    const result = evaluate(
                        formula.tree,
                        readCell
                    );

                    if (Array.isArray(result)) {
                        fail('#VALUE!');
                    }

                    values.set(
                        frame.reference,
                        result ?? 0
                    );
                } catch (error) {
                    values.set(
                        frame.reference,
                        normalizeError(error)
                    );
                }
            }

            active.delete(frame.reference);
            stack.pop();
        }
    }

    return values;
}

export function displayValue(value) {
    if (value instanceof FormulaError) {
        return value.code;
    }

    if (value === null || value === undefined) {
        return '';
    }

    return String(value);
}

export function isFormulaError(value) {
    return value instanceof FormulaError;
}

// Native document validation

export function normalizeCell(cell) {
    if (
        !cell ||
        typeof cell !== 'object' ||
        typeof cell.raw !== 'string'
    ) {
        throw new Error('Invalid cell content.');
    }

    if (cell.raw.length > MAX_CELL_LENGTH) {
        throw new Error('Cell content is too long.');
    }

    const result = {
        raw: cell.raw
    };

    if (cell.bold === true) {
        result.bold = true;
    }

    if (/^#[0-9a-f]{6}$/i.test(cell.color ?? '')) {
        result.color = cell.color;
    }

    if (/^#[0-9a-f]{6}$/i.test(cell.fill ?? '')) {
        result.fill = cell.fill;
    }

    return result;
}

export function normalizeCells(input) {
    if (
        !input ||
        typeof input !== 'object' ||
        Array.isArray(input)
    ) {
        throw new Error('Invalid worksheet.');
    }

    const result = {};

    for (const [reference, cell] of Object.entries(input)) {
        coordinates(reference);

        result[reference.toUpperCase()] =
            normalizeCell(cell);
    }

    return result;
}

// Delimited text parsing.
// Supports quoted fields, escaped quotes and line breaks.

export function parseDelimited(input, delimiter = ',') {
    const text = input.replace(/^\uFEFF/, '');

    if (!text.length) return [];

    const rows = [];
    let row = [];
    let field = '';

    let quoted = false;
    let closedQuote = false;
    let endedRow = false;

    function pushField() {
        if (field.length > MAX_CELL_LENGTH) {
            throw new Error('Cell content is too long.');
        }

        row.push(field);

        if (row.length > COLS) {
            throw new Error('Column capacity exceeded.');
        }

        field = '';
        closedQuote = false;
    }

    function pushRow() {
        pushField();

        rows.push(row);

        if (rows.length > ROWS) {
            throw new Error('Row capacity exceeded.');
        }

        row = [];
    }

    for (let index = 0; index < text.length; index++) {
        const character = text[index];

        endedRow = false;

        if (quoted) {
            if (character === '"') {
                if (text[index + 1] === '"') {
                    field += '"';
                    index++;
                } else {
                    quoted = false;
                    closedQuote = true;
                }
            } else {
                field += character;
            }

            continue;
        }

        if (character === delimiter) {
            pushField();
            continue;
        }

        if (
            character === '\n' ||
            character === '\r'
        ) {
            if (
                character === '\r' &&
                text[index + 1] === '\n'
            ) {
                index++;
            }

            pushRow();
            endedRow = true;
            continue;
        }

        if (closedQuote) {
            throw new Error('Invalid quoted field.');
        }

        if (character === '"' && field === '') {
            quoted = true;
        } else {
            field += character;
        }
    }

    if (quoted) {
        throw new Error('Unclosed quoted field.');
    }

    if (!endedRow) {
        pushRow();
    }

    return rows;
}

// Imported CSV formulas are treated as literal text.

export function importedRaw(value) {
    return /^[=']/.test(value)
        ? "'" + value
        : value;
}

export function csvToCells(text) {
    const cells = {};

    parseDelimited(text).forEach((row, rowIndex) => {
        row.forEach((value, colIndex) => {
            if (value !== '') {
                cells[address(rowIndex, colIndex)] =
                    normalizeCell({
                        raw: importedRaw(value)
                    });
            }
        });
    });

    return cells;
}

// Export calculated values rather than executable formulas.
// Neutralize text that another spreadsheet could interpret
// as a formula when opening the exported CSV.

function encodeCsvField(value) {
    let text = displayValue(value);

    if (
        typeof value === 'string' &&
        /^[\s]*[=+\-@]/.test(text)
    ) {
        text = "'" + text;
    }

    if (/[",\r\n]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
    }

    return text;
}

export function cellsToCsv(cells, values) {
    let lastRow = -1;
    let lastCol = -1;

    for (const [reference, cell] of Object.entries(cells)) {
        if (!cell.raw) continue;

        const { row, col } = coordinates(reference);

        lastRow = Math.max(lastRow, row);
        lastCol = Math.max(lastCol, col);
    }

    const rows = [];

    for (let row = 0; row <= lastRow; row++) {
        const fields = [];

        for (let col = 0; col <= lastCol; col++) {
            fields.push(
                encodeCsvField(
                    values.get(address(row, col))
                )
            );
        }

        rows.push(fields.join(','));
    }

    return rows.join('\r\n');
}