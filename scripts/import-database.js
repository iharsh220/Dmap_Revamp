#!/usr/bin/env node
// Import a generated SQL file (database/import/dmap_full_import.sql) into an EMPTY database.
//
//   node scripts/import-database.js --database <name> [--file path]
//
// Connection host/port/user/password come from .env (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD).
// The target must be empty: the script refuses to touch a database that already has tables.
// Handles `DELIMITER` blocks (triggers) like the mysql CLI, runs on one connection so session
// settings and the transaction apply, and stops at the first failing statement.
require('dotenv').config({ quiet: true });
const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');

function args() {
    const out = { file: path.join(__dirname, '../database/import/dmap_full_import.sql') };
    const list = process.argv.slice(2);
    for (let i = 0; i < list.length; i++) {
        if (list[i] === '--database') out.database = list[++i];
        else if (list[i] === '--file') out.file = list[++i];
    }
    if (!out.database || !/^[A-Za-z0-9_]+$/.test(out.database)) {
        console.error('Usage: node scripts/import-database.js --database <empty_database_name> [--file path]');
        process.exit(2);
    }
    return out;
}

/** Split SQL text into statements, honouring quotes, comments and DELIMITER directives.
 *  Works on indexes (no per-character string building) so a 100 MB file splits in seconds. */
function* statements(text) {
    let delimiter = ';';
    let start = 0;            // start of the current statement
    let parts = [];           // text pieces of the current statement (comments removed)
    let i = 0;
    const n = text.length;
    const flushPiece = upto => { if (upto > start) parts.push(text.slice(start, upto)); };
    while (i < n) {
        const ch = text.charCodeAt(i);
        // DELIMITER directive at the start of a line, outside a statement
        if (ch === 68 /* D */ && (i === 0 || text.charCodeAt(i - 1) === 10) && text.startsWith('DELIMITER', i)
            && (parts.join('') + text.slice(start, i)).trim() === '') {
            const end = text.indexOf('\n', i);
            delimiter = text.slice(i + 9, end === -1 ? n : end).trim();
            i = end === -1 ? n : end + 1;
            start = i; parts = [];
            continue;
        }
        if (ch === 39 || ch === 34 || ch === 96) { // ' " `
            const q = ch;
            i++;
            while (i < n) {
                const c = text.charCodeAt(i);
                if (c === 92 && q !== 96) { i += 2; continue; } // backslash escape
                i++;
                if (c === q) break;
            }
            continue;
        }
        if (ch === 45 && text.charCodeAt(i + 1) === 45 && /\s/.test(text[i + 2] ?? ' ')) { // -- comment
            flushPiece(i);
            const end = text.indexOf('\n', i);
            i = end === -1 ? n : end + 1;
            start = i; parts.push('\n');
            continue;
        }
        if (ch === 47 && text.charCodeAt(i + 1) === 42 && text[i + 2] !== '!') { // /* comment */
            flushPiece(i);
            const end = text.indexOf('*/', i + 2);
            i = end === -1 ? n : end + 2;
            start = i;
            continue;
        }
        if (text.startsWith(delimiter, i)) {
            flushPiece(i);
            const sql = parts.join('').trim();
            if (sql) yield sql;
            i += delimiter.length;
            start = i; parts = [];
            continue;
        }
        i++;
    }
    flushPiece(n);
    const rest = parts.join('').trim();
    if (rest) yield rest;
}

async function main() {
    const { database, file } = args();
    const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD } = process.env;
    if (!DB_HOST || !DB_USER) throw new Error('DB_HOST and DB_USER must be set in .env');
    const text = fs.readFileSync(file, 'utf8');
    const connection = await mysql.createConnection({
        host: DB_HOST, port: Number(DB_PORT || 3306), user: DB_USER, password: DB_PASSWORD, database,
        charset: 'utf8mb4', connectTimeout: 20000
    });
    try {
        const [tables] = await connection.query('SHOW FULL TABLES');
        if (tables.length) {
            throw new Error(`Database ${database} is not empty (${tables.length} tables/views). Import aborted; nothing was changed.`);
        }
        const [[version]] = await connection.query('SELECT VERSION() AS v');
        console.log(`Connected to ${database} (server ${version.v}). Importing ${path.basename(file)} ...`);
        let count = 0;
        const started = Date.now();
        for (const sql of statements(text)) {
            count++;
            try {
                await connection.query(sql);
            } catch (error) {
                const head = sql.replace(/\s+/g, ' ').slice(0, 160);
                console.error(`\nFailed at statement #${count}: ${head}`);
                console.error(`${error.code || ''} ${error.sqlMessage || error.message}`);
                await connection.query('ROLLBACK').catch(() => {});
                process.exitCode = 1;
                return;
            }
            if (count % 100 === 0) process.stdout.write(`\r  ${count} statements, ${Math.round((Date.now() - started) / 1000)} s`);
        }
        console.log(`\rDone: ${count} statements in ${Math.round((Date.now() - started) / 1000)} s.`);
    } finally {
        await connection.end();
    }
}

if (require.main === module) main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
module.exports = { statements };
