<!-- source: G1.4, A-048, A-085, D-143 -->
- Front matter: optional `touches` ids, paired `wrong`/`wrong-on`; Limen's commands write the dates (source: `templates/picture/CONTRACT.md#ticket-front-matter`).
- Place ids: the `id:` lines of the files in `$LIMEN_CONTEXT_ROOT/.limen/picture/nodes/`; do not guess (source: `templates/picture/CONTRACT.md#ticket-front-matter`).
- Check: `limen picture build --dir "$LIMEN_CONTEXT_ROOT/.limen/picture" --strict` checks every ticket against the map. Each diagnostic names the file, the line and the fix (source: `templates/picture/CONTRACT.md#ticket-front-matter`).
