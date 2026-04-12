# B+ Tree Student Index Visualizer (MSSV + Name)

Live visualizer: https://nvvinh0.github.io/bplustree_index_visualizer/

## Description
This project is a browser-based visualizer for B+ tree indexing with a small heap-storage simulation.

It models two indexes:

1. `MSSV` B+ tree: `MSSV -> (block, offset)`
2. `Name` B+ tree: `normalized_name -> list[(block, offset)]`

Records are stored physically in heap blocks, and indexes point to physical addresses rather than deriving location from key values.

## Motivation
The repository combines a b+tree index with a teaching/inspection UI for CS523.Q21 - HK1/2026 - UIT. 
The app is designed as a teaching/demo tool for understanding:

* B+ tree insert/search/delete steps
* Primary and secondary indexing
* Heap storage addressing (`block`, `offset`)
* Free-list reuse after deletion
* Name normalization and prefix lookup behavior

## Features

* Dual B+ tree indexes:
  * Primary index on `MSSV`
  * Secondary index on normalized name (supports duplicate original names)
* Heap storage simulator:
  * `BLOCK_SIZE = 32`
  * `RECORD_SIZE = 4`
  * slot allocation with free-list reuse
* Step-by-step B+ tree visualization:
  * Previous/Next step navigation
  * Pseudocode panel with highlighted line
  * Key-level highlight for comparisons
* Tree tabs:
  * `MSSV Tree`
  * `Name Tree`
* Table tabs:
  * `All Records`
  * `Search Results`
  * `MSSV Index`
* Name index table with:
  * normalized key
  * original display names
  * pointer list `(block, offset)`
* Name search:
  * case-insensitive
  * diacritics removed
  * prefix matching

## Libraries

* HTML/CSS/JavaScript
* D3.js (via CDN)

No build tools are required.

## Build Instructions

No compilation is required.

1. Keep this directory structure intact:
   * `index.html`
   * `css/style.css`
   * `js/bplustree.js`
   * `js/visual.js`
2. Open `index.html` directly in a modern browser.

Optional local server:

```bash
python -m http.server
```

Then open `http://localhost:8000/bplustree_index_visualizer/`.

## Tests

There is no dedicated automated UI test suite in this folder.

Basic validation can be done by:

* Inserting records and verifying both index tables update
* Deleting records and verifying free-slot reuse
* Searching by MSSV and by name prefix
* Switching tree tabs and stepping through operations

## Usage

### 1. Insert record

Fill:

* `MSSV`
* `Ho va ten`
* `Gioi tinh`

Choose `Insert` in `MSSV Operation`, then execute.

### 2. Search by MSSV

Choose `Search` in `MSSV Operation`, enter MSSV, execute.

### 3. Search by name

Use `Search Ho va ten` input.

The app normalizes text (lowercase, diacritics removed) and returns prefix matches.

### 4. Delete record

Choose `Delete` in `MSSV Operation` and execute.

The slot is returned to free list and can be reused by future inserts.

### 5. Inspect indexes and storage mapping

* `MSSV Index` tab shows `MSSV -> (block, offset)`
* Name index table shows `normalized_name -> list[(block, offset)]`

## How it Works

1. On insert:
   * Allocate a slot from free list, or from next unallocated slot
   * Write record to heap block
   * Insert pointers into both B+ trees
2. On delete:
   * Resolve pointer from `MSSV` tree
   * Remove corresponding entries from both trees
   * Free the slot back to free list
3. On search:
   * MSSV: direct lookup in primary tree
   * Name: prefix match over normalized-name index entries
4. Visualization:
   * Operation steps are captured with snapshots and pseudocode pointers
   * Key comparisons are highlighted at cell level
