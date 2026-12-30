const editor = document.getElementById("editor");
const preview = document.getElementById("preview");
const count = document.getElementById("count");
const statusText = document.getElementById("status");
const STORAGE_KEY = "markdownText";

const sample = `# Welcome
This is **bold**, this is *italic* and this is \`code\`.

## Shopping list
- Notebook
- Pen

1. Write
2. Preview

> Markdown is easy to read.

\`\`\`
console.log("Hello");
\`\`\`

[MDN Web Docs](https://developer.mozilla.org)`;

// Turn special characters into text so typed HTML cannot run
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Bold, italic and links inside a line
function formatText(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

// Inline code is kept as it is; other parts are formatted
function inline(text) {
  return text.split(/(`[^`]+`)/).map((part) =>
    /^`[^`]+`$/.test(part)
      ? `<code>${part.slice(1, -1)}</code>`
      : formatText(part)
  ).join("");
}

// Read the text line by line and build HTML blocks
function parseMarkdown(markdown) {
  const lines = escapeHtml(markdown).split(/\r?\n/);
  let html = "";
  let list = "";      // "ul", "ol" or empty
  let code = null;    // lines of an open code block

  const closeList = () => {
    if (list) html += `</${list}>`;
    list = "";
  };

  for (const line of lines) {
    if (line.startsWith("```")) {
      closeList();
      if (code === null) {
        code = [];
      } else {
        html += `<pre><code>${code.join("\n")}</code></pre>`;
        code = null;
      }
      continue;
    }
    if (code !== null) {
      code.push(line);
      continue;
    }

    const heading = line.match(/^(#{1,3}) (.*)/);
    const bullet = line.match(/^[-*] (.*)/);
    const number = line.match(/^\d+\. (.*)/);

    if (bullet || number) {
      const type = bullet ? "ul" : "ol";
      if (list !== type) {
        closeList();
        html += `<${type}>`;
        list = type;
      }
      html += `<li>${inline((bullet || number)[1])}</li>`;
      continue;
    }
    closeList();

    if (heading) {
      const level = heading[1].length;
      html += `<h${level}>${inline(heading[2])}</h${level}>`;
    } else if (line.startsWith("&gt; ")) {
      html += `<blockquote>${inline(line.slice(5))}</blockquote>`;
    } else if (line.trim() !== "") {
      html += `<p>${inline(line)}</p>`;
    }
  }
  closeList();
  if (code !== null) html += `<pre><code>${code.join("\n")}</code></pre>`;
  return html;
}

function update() {
  const text = editor.value;
  preview.innerHTML = parseMarkdown(text);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  count.textContent = `${words} words | ${text.length} characters`;
  try {
    localStorage.setItem(STORAGE_KEY, text);
    statusText.textContent = "Saved";
  } catch (error) {
    statusText.textContent = "Could not save in this browser";
  }
}

// Wrap the selected text with Markdown symbols
function insert(before, after) {
  const { selectionStart: start, selectionEnd: end, value } = editor;
  const selected = value.slice(start, end) || "text";
  editor.setRangeText(before + selected + after, start, end, "end");
  editor.focus();
  update();
}

document.querySelectorAll("[data-before]").forEach((button) => {
  button.addEventListener("click", () =>
    insert(button.dataset.before, button.dataset.after));
});

document.getElementById("copyButton").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(preview.innerHTML);
    statusText.textContent = "HTML copied";
  } catch (error) {
    statusText.textContent = "Copy failed";
  }
});

document.getElementById("downloadButton").addEventListener("click", () => {
  const blob = new Blob([editor.value], { type: "text/markdown" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "document.md";
  link.click();
  URL.revokeObjectURL(link.href);
});

document.getElementById("clearButton").addEventListener("click", () => {
  if (confirm("Clear all text?")) {
    editor.value = "";
    update();
  }
});

editor.addEventListener("input", update);

// Restore the saved text, or show the sample on the first visit
let saved = null;
try {
  saved = localStorage.getItem(STORAGE_KEY);
} catch (error) {
  console.error(error);
}
editor.value = saved === null ? sample : saved;
update();
