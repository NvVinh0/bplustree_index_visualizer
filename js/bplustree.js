(function () {
  let NODE_ID = 0;

  class BPlusNode {
    constructor(leaf) {
      this.id = `n${NODE_ID++}`;
      this.leaf = leaf;
      this.keys = [];
      this.values = [];
      this.children = [];
      this.parent = null;
      this.next = null;
    }
  }

  class BPlusTree {
    constructor(order = 3) {
      if (order < 3) throw new Error("Order must be >= 3");
      this.order = order;
      this.maxKeys = order - 1;
      this.minChildren = Math.ceil(order / 2);
      this.minLeafKeys = Math.ceil(this.maxKeys / 2);
      this.root = null;
    }

    reset() {
      this.root = null;
    }

    compareKeys(a, b) {
      const an = typeof a === "number" ? a : Number(a);
      const bn = typeof b === "number" ? b : Number(b);
      if (!Number.isNaN(an) && !Number.isNaN(bn)) return an - bn;
      return String(a).localeCompare(String(b));
    }

    buildStep(action, description, line, phase, highlights = [], keyHighlights = []) {
      return {
        action,
        description,
        pseudocodeLine: line,
        phase,
        highlights,
        keyHighlights,
        snapshot: this.toSerializable(highlights, keyHighlights),
      };
    }

    makeRecorder(steps) {
      return (action, description, line, phase, highlights = [], keyHighlights = []) => {
        steps.push(this.buildStep(action, description, line, phase, highlights, keyHighlights));
      };
    }

    searchSteps(key) {
      const steps = [];
      const add = this.makeRecorder(steps);
      const code = [
        "1. if root is empty: return not found",
        "2. set current = root",
        "3. while current is internal: compare separators and descend",
        "4. at leaf: compare keys one by one",
        "5. if equal key found: return found",
        "6. otherwise: return not found",
      ];

      if (!this.root) {
        add("search_empty", `Tree empty, key ${key} not found.`, 0, "init");
        return { steps, code, changed: false };
      }

      let node = this.root;
      add("start_root", `Start search at root ${node.id}.`, 1, "traversal", [node.id]);

      while (!node.leaf) {
        add("visit_internal", `At internal node ${node.id}.`, 2, "traversal", [node.id]);
        let moved = false;

        for (let i = 0; i < node.keys.length; i += 1) {
          add("compare_internal", `Compare ${key} with separator ${node.keys[i]} (index ${i}).`, 2, "compare", [node.id], [{ nodeId: node.id, keyIndex: i }]);
          if (this.compareKeys(key, node.keys[i]) < 0) {
            const next = node.children[i];
            add("descend", `Key ${key} < ${node.keys[i]}, descend to child ${i} (${next.id}).`, 2, "descend", [node.id, next.id]);
            node = next;
            moved = true;
            break;
          }
        }

        if (!moved) {
          const i = node.keys.length;
          const next = node.children[i];
          add("descend_right", `Key ${key} >= all separators, descend rightmost to child ${i} (${next.id}).`, 2, "descend", [node.id, next.id]);
          node = next;
        }
      }

      add("reach_leaf", `Reached leaf ${node.id}.`, 3, "leaf_scan", [node.id]);

      for (let i = 0; i < node.keys.length; i += 1) {
        add("compare_leaf", `Compare ${key} with leaf key ${node.keys[i]} (index ${i}).`, 3, "compare", [node.id], [{ nodeId: node.id, keyIndex: i }]);
        if (this.compareKeys(node.keys[i], key) === 0) {
          add("found", `Found key ${key} in leaf ${node.id}.`, 4, "result", [node.id]);
          return { steps, code, changed: false };
        }
      }

      add("not_found", `Key ${key} is not present in leaf ${node.id}.`, 5, "result", [node.id]);
      return { steps, code, changed: false };
    }

    insertSteps(key, value) {
      const steps = [];
      const add = this.makeRecorder(steps);
      const code = [
        "1. if tree empty: create root leaf and insert key",
        "2. traverse internal nodes to locate target leaf",
        "3. at leaf: find sorted insertion position",
        "4. if duplicate key exists: stop",
        "5. insert key into leaf",
        "6. if leaf does not overflow: finish",
        "7. if overflow: split node and push separator upward",
        "8. if split reaches root: create new root",
      ];

      const changed = this.insertCore(key, value, add);
      if (!changed) {
        return { steps, code, changed: false };
      }
      return { steps, code, changed: true };
    }

    insertCore(key, value, add = null) {
      if (!this.root) {
        const leaf = new BPlusNode(true);
        leaf.keys.push(key);
        leaf.values.push(value);
        this.root = leaf;
        if (add) add("insert_root", `Tree empty: create root leaf ${leaf.id}, insert ${key}.`, 0, "init", [leaf.id]);
        return true;
      }

      let node = this.root;
      if (add) add("start_root", `Start insertion at root ${node.id}.`, 1, "traversal", [node.id]);

      while (!node.leaf) {
        if (add) add("visit_internal", `At internal node ${node.id}.`, 1, "traversal", [node.id]);
        let moved = false;
        for (let i = 0; i < node.keys.length; i += 1) {
          if (add) add("compare_internal", `Compare ${key} with separator ${node.keys[i]} (index ${i}).`, 1, "compare", [node.id], [{ nodeId: node.id, keyIndex: i }]);
          if (this.compareKeys(key, node.keys[i]) < 0) {
            const next = node.children[i];
            if (add) add("descend", `Descend to child ${i} (${next.id}).`, 1, "descend", [node.id, next.id]);
            node = next;
            moved = true;
            break;
          }
        }
        if (!moved) {
          const i = node.keys.length;
          const next = node.children[i];
          if (add) add("descend_right", `Descend to rightmost child ${i} (${next.id}).`, 1, "descend", [node.id, next.id]);
          node = next;
        }
      }

      if (add) add("reach_leaf", `Reached leaf ${node.id}.`, 2, "leaf_insert", [node.id]);

      let insertPos = 0;
      while (insertPos < node.keys.length && this.compareKeys(node.keys[insertPos], key) < 0) {
        if (add) add("compare_leaf", `Leaf compare: ${node.keys[insertPos]} < ${key}, move right.`, 2, "compare", [node.id], [{ nodeId: node.id, keyIndex: insertPos }]);
        insertPos += 1;
      }

      if (insertPos < node.keys.length && this.compareKeys(node.keys[insertPos], key) === 0) {
        node.values[insertPos] = value;
        if (add) add("duplicate", `Key ${key} already exists, value updated in leaf ${node.id}.`, 3, "duplicate", [node.id], [{ nodeId: node.id, keyIndex: insertPos }]);
        return true;
      }

      if (add) add("insert_position", `Insert ${key} at leaf ${node.id}, index ${insertPos}.`, 4, "leaf_insert", [node.id], [{ nodeId: node.id, keyIndex: Math.min(insertPos, node.keys.length) }]);
      node.keys.splice(insertPos, 0, key);
      node.values.splice(insertPos, 0, value);
      if (add) add("leaf_after_insert", `Leaf ${node.id} after insert: [${node.keys.join(", ")}].`, 4, "leaf_insert", [node.id]);

      if (node.keys.length <= this.maxKeys) {
        this.updateAncestorMins(node);
        if (add) add("insert_done", `No overflow in leaf ${node.id}; insertion complete.`, 5, "done", [node.id]);
        return true;
      }

      this.splitUpward(node, add);
      return true;
    }

    splitUpward(node, add = null) {
      let current = node;

      while (current && ((current.leaf && current.keys.length > this.maxKeys) || (!current.leaf && current.children.length > this.order))) {
        if (current.leaf) {
          const right = new BPlusNode(true);
          const total = current.keys.length;
          const splitIndex = Math.floor(total / 2); // median goes to right node
          right.keys = current.keys.splice(splitIndex);
          right.values = current.values.splice(splitIndex);
          right.next = current.next;
          current.next = right;

          const promoted = right.keys[0];
          if (add) {
            add(
              "split_leaf",
              `Leaf overflow: split ${current.id} at index ${splitIndex}. Left=[${current.keys.join(", ")}], Right=[${right.keys.join(", ")}], promoted=${promoted} (median in right).`,
              6,
              "split_leaf",
              [current.id, right.id]
            );
          }
          current = this.insertRightSiblingToParent(current, right, add);
        } else {
          const right = new BPlusNode(false);
          const splitChildIndex = Math.floor(current.children.length / 2);
          right.children = current.children.splice(splitChildIndex);
          for (const child of right.children) child.parent = right;

          this.rebuildInternalKeys(current);
          this.rebuildInternalKeys(right);

          const promoted = this.firstKey(right);
          if (add) {
            add(
              "split_internal",
              `Internal overflow: split ${current.id}. New right node ${right.id}, promoted separator ${promoted}.`,
              6,
              "split_internal",
              [current.id, right.id]
            );
          }
          current = this.insertRightSiblingToParent(current, right, add);
        }
      }
    }

    insertRightSiblingToParent(left, right, add = null) {
      if (left === this.root) {
        const newRoot = new BPlusNode(false);
        newRoot.children = [left, right];
        left.parent = newRoot;
        right.parent = newRoot;
        this.rebuildInternalKeys(newRoot);
        this.root = newRoot;

        if (add) add("new_root", `Split reached root: create new root ${newRoot.id}.`, 7, "root_split", [newRoot.id]);
        return null;
      }

      const parent = left.parent;
      right.parent = parent;
      const leftIndex = parent.children.indexOf(left);
      parent.children.splice(leftIndex + 1, 0, right);
      this.rebuildInternalKeys(parent);
      this.updateAncestorMins(parent);

      if (add) {
        add(
          "insert_parent_separator",
          `Insert new child ${right.id} into parent ${parent.id}; parent separators now [${parent.keys.join(", ")}].`,
          6,
          "promote",
          [parent.id, right.id]
        );
      }

      return parent;
    }

    deleteSteps(key) {
      const steps = [];
      const add = this.makeRecorder(steps);
      const code = [
        "1. if tree empty: stop",
        "2. traverse internal nodes to find target leaf",
        "3. at leaf: verify key exists",
        "4. remove key from leaf",
        "5. if leaf underflows: try borrowing from sibling",
        "6. if borrow fails: merge with sibling",
        "7. if parent underflows: rebalance upward",
        "8. if root becomes redundant: shrink root",
      ];

      const changed = this.deleteCore(key, add);
      return { steps, code, changed };
    }

    deleteCore(key, add = null) {
      if (!this.root) {
        if (add) add("delete_empty", `Tree empty: cannot delete ${key}.`, 0, "init");
        return false;
      }

      let node = this.root;
      if (add) add("start_root", `Start deletion at root ${node.id}.`, 1, "traversal", [node.id]);

      while (!node.leaf) {
        if (add) add("visit_internal", `At internal node ${node.id}.`, 1, "traversal", [node.id]);
        let moved = false;
        for (let i = 0; i < node.keys.length; i += 1) {
          if (add) add("compare_internal", `Compare ${key} with separator ${node.keys[i]} (index ${i}).`, 1, "compare", [node.id], [{ nodeId: node.id, keyIndex: i }]);
          if (this.compareKeys(key, node.keys[i]) < 0) {
            const next = node.children[i];
            if (add) add("descend", `Descend to child ${i} (${next.id}).`, 1, "descend", [node.id, next.id]);
            node = next;
            moved = true;
            break;
          }
        }
        if (!moved) {
          const i = node.keys.length;
          const next = node.children[i];
          if (add) add("descend_right", `Descend to rightmost child ${i} (${next.id}).`, 1, "descend", [node.id, next.id]);
          node = next;
        }
      }

      if (add) add("reach_leaf", `Reached leaf ${node.id}.`, 2, "leaf_delete", [node.id]);

      const idx = node.keys.findIndex((k) => this.compareKeys(k, key) === 0);
      if (idx === -1) {
        if (add) add("missing", `Key ${key} not found in leaf ${node.id}.`, 2, "result", [node.id]);
        return false;
      }

      node.keys.splice(idx, 1);
      node.values.splice(idx, 1);
      if (add) add("delete_leaf_key", `Removed key ${key} from leaf ${node.id}.`, 3, "leaf_delete", [node.id], [{ nodeId: node.id, keyIndex: Math.max(0, idx - 1) }]);

      if (node === this.root) {
        if (node.keys.length === 0) {
          this.root = null;
          if (add) add("root_empty", "Root leaf became empty; tree is now empty.", 7, "root_shrink");
        } else if (add) {
          add("delete_done", "Deletion complete at root leaf (no rebalance needed).", 3, "done", [node.id]);
        }
        return true;
      }

      if (node.keys.length >= this.minLeafKeys) {
        this.updateAncestorMins(node);
        if (add) add("delete_done", "Leaf still satisfies minimum keys; deletion complete.", 3, "done", [node.id]);
        return true;
      }

      if (add) add("leaf_underflow", `Leaf ${node.id} underflow detected.`, 4, "underflow", [node.id]);
      this.rebalanceLeaf(node, add);
      return true;
    }

    rebalanceLeaf(leaf, add = null) {
      const parent = leaf.parent;
      const idx = parent.children.indexOf(leaf);
      const left = idx > 0 ? parent.children[idx - 1] : null;
      const right = idx < parent.children.length - 1 ? parent.children[idx + 1] : null;

      if (left && left.keys.length > this.minLeafKeys) {
        const borrowed = left.keys.pop();
        const borrowedValue = left.values.pop();
        leaf.keys.unshift(borrowed);
        leaf.values.unshift(borrowedValue);
        this.rebuildInternalKeys(parent);
        this.updateAncestorMins(parent);
        if (add) add("borrow_left_leaf", `Borrow key ${borrowed} from left sibling ${left.id} to leaf ${leaf.id}.`, 4, "borrow", [left.id, leaf.id, parent.id]);
        return;
      }

      if (right && right.keys.length > this.minLeafKeys) {
        const borrowed = right.keys.shift();
        const borrowedValue = right.values.shift();
        leaf.keys.push(borrowed);
        leaf.values.push(borrowedValue);
        this.rebuildInternalKeys(parent);
        this.updateAncestorMins(parent);
        if (add) add("borrow_right_leaf", `Borrow key ${borrowed} from right sibling ${right.id} to leaf ${leaf.id}.`, 4, "borrow", [leaf.id, right.id, parent.id]);
        return;
      }

      if (left) {
        left.keys.push(...leaf.keys);
        left.values.push(...leaf.values);
        left.next = leaf.next;
        parent.children.splice(idx, 1);
        this.rebuildInternalKeys(parent);
        if (add) add("merge_left_leaf", `Merge leaf ${leaf.id} into left sibling ${left.id}.`, 5, "merge", [left.id, parent.id]);
        this.handleInternalUnderflow(parent, add);
        return;
      }

      if (right) {
        leaf.keys.push(...right.keys);
        leaf.values.push(...right.values);
        leaf.next = right.next;
        parent.children.splice(idx + 1, 1);
        this.rebuildInternalKeys(parent);
        if (add) add("merge_right_leaf", `Merge right sibling ${right.id} into leaf ${leaf.id}.`, 5, "merge", [leaf.id, parent.id]);
        this.handleInternalUnderflow(parent, add);
      }
    }

    handleInternalUnderflow(node, add = null) {
      if (node === this.root) {
        if (node.children.length === 0) {
          this.root = null;
          if (add) add("root_empty", "Root became empty after merge; tree is empty.", 7, "root_shrink");
          return;
        }
        if (node.children.length === 1) {
          this.root = node.children[0];
          this.root.parent = null;
          if (add) add("root_shrink", `Root had one child; promote ${this.root.id} as new root.`, 7, "root_shrink", [this.root.id]);
          return;
        }
        this.rebuildInternalKeys(node);
        return;
      }

      if (node.children.length >= this.minChildren) {
        this.rebuildInternalKeys(node);
        this.updateAncestorMins(node);
        if (add) add("internal_ok", `Internal node ${node.id} meets minimum children after adjustment.`, 6, "done", [node.id]);
        return;
      }

      if (add) add("internal_underflow", `Internal node ${node.id} underflow detected.`, 6, "underflow", [node.id]);

      const parent = node.parent;
      const idx = parent.children.indexOf(node);
      const left = idx > 0 ? parent.children[idx - 1] : null;
      const right = idx < parent.children.length - 1 ? parent.children[idx + 1] : null;

      if (left && left.children.length > this.minChildren) {
        const child = left.children.pop();
        child.parent = node;
        node.children.unshift(child);
        this.rebuildInternalKeys(left);
        this.rebuildInternalKeys(node);
        this.rebuildInternalKeys(parent);
        this.updateAncestorMins(parent);
        if (add) add("borrow_left_internal", `Borrow child ${child.id} from left internal sibling ${left.id}.`, 6, "borrow", [left.id, node.id, parent.id]);
        return;
      }

      if (right && right.children.length > this.minChildren) {
        const child = right.children.shift();
        child.parent = node;
        node.children.push(child);
        this.rebuildInternalKeys(right);
        this.rebuildInternalKeys(node);
        this.rebuildInternalKeys(parent);
        this.updateAncestorMins(parent);
        if (add) add("borrow_right_internal", `Borrow child ${child.id} from right internal sibling ${right.id}.`, 6, "borrow", [node.id, right.id, parent.id]);
        return;
      }

      if (left) {
        for (const child of node.children) {
          child.parent = left;
          left.children.push(child);
        }
        parent.children.splice(idx, 1);
        this.rebuildInternalKeys(left);
        this.rebuildInternalKeys(parent);
        if (add) add("merge_left_internal", `Merge internal node ${node.id} into left sibling ${left.id}.`, 6, "merge", [left.id, parent.id]);
        this.handleInternalUnderflow(parent, add);
        return;
      }

      if (right) {
        for (const child of right.children) {
          child.parent = node;
          node.children.push(child);
        }
        parent.children.splice(idx + 1, 1);
        this.rebuildInternalKeys(node);
        this.rebuildInternalKeys(parent);
        if (add) add("merge_right_internal", `Merge right internal sibling ${right.id} into node ${node.id}.`, 6, "merge", [node.id, parent.id]);
        this.handleInternalUnderflow(parent, add);
      }
    }

    search(key) {
      const leaf = this.findLeaf(key);
      if (!leaf) return { found: false, path: [] };
      const index = leaf.keys.findIndex((k) => this.compareKeys(k, key) === 0);
      return { found: index !== -1, leafId: leaf.id, index, value: index !== -1 ? leaf.values[index] : null };
    }

    insert(key, value) {
      const changed = this.insertCore(key, value, null);
      return { ok: changed, message: changed ? `Inserted ${key}.` : `Key ${key} already exists.` };
    }

    delete(key) {
      const changed = this.deleteCore(key, null);
      return { ok: changed, message: changed ? `Deleted ${key}.` : `Key ${key} not found or tree empty.` };
    }

    findLeaf(key) {
      if (!this.root) return null;
      let node = this.root;
      while (!node.leaf) {
        let i = 0;
        while (i < node.keys.length && this.compareKeys(key, node.keys[i]) >= 0) i += 1;
        node = node.children[i];
      }
      return node;
    }

    rebuildInternalKeys(node) {
      if (!node || node.leaf) return;
      node.keys = [];
      for (let i = 1; i < node.children.length; i += 1) {
        node.keys.push(this.firstKey(node.children[i]));
      }
    }

    updateAncestorMins(node) {
      let current = node ? node.parent : null;
      while (current) {
        this.rebuildInternalKeys(current);
        current = current.parent;
      }
    }

    firstKey(node) {
      let current = node;
      while (current && !current.leaf) current = current.children[0];
      return current && current.keys.length ? current.keys[0] : null;
    }

    leafChain() {
      const out = [];
      let node = this.root;
      if (!node) return out;
      while (node && !node.leaf) node = node.children[0];
      while (node) {
        out.push(`[${node.keys.join(", ")}]`);
        node = node.next;
      }
      return out;
    }

    entries() {
      const out = [];
      let node = this.root;
      if (!node) return out;
      while (node && !node.leaf) node = node.children[0];
      while (node) {
        for (let i = 0; i < node.keys.length; i += 1) {
          out.push({ key: node.keys[i], value: node.values[i] });
        }
        node = node.next;
      }
      return out;
    }

    toSerializable(highlightIds = [], keyHighlights = []) {
      const highlighted = new Set(highlightIds);
      const keyMap = new Map();
      for (const item of keyHighlights) {
        if (!item || typeof item.nodeId !== "string" || !Number.isInteger(item.keyIndex)) continue;
        if (!keyMap.has(item.nodeId)) keyMap.set(item.nodeId, new Set());
        keyMap.get(item.nodeId).add(item.keyIndex);
      }

      const build = (node) => {
        if (!node) return null;
        return {
          id: node.id,
          leaf: node.leaf,
          keys: [...node.keys],
          highlighted: highlighted.has(node.id),
          highlightedKeyIndexes: keyMap.has(node.id) ? [...keyMap.get(node.id)] : [],
          children: node.children.map((child) => build(child)),
        };
      };

      const leaves = [];
      let cursor = this.root;
      while (cursor && !cursor.leaf) cursor = cursor.children[0];
      while (cursor) {
        leaves.push(cursor.id);
        cursor = cursor.next;
      }

      return { root: build(this.root), leaves };
    }
  }

  window.BPlusTree = BPlusTree;
})();
