// 轻量 Markdown 渲染：仅做必要子集，所有文本先做 HTML 转义再拼装，避免 XSS
function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function inline(src: string): string {
  let s = esc(src)
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>')
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  return s
}

export function renderMarkdown(src: string): { html: string; toc: { id: string; text: string }[] } {
  const lines = src.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  const toc: { id: string; text: string }[] = []
  let i = 0
  let inCode = false
  let codeBuf: string[] = []

  const closeList = (stack: string[]) => {
    while (stack.length) out.push(`</${stack.pop()}>`)
  }

  while (i < lines.length) {
    const line = lines[i]

    // 代码块
    if (line.trim().startsWith('```')) {
      if (!inCode) { inCode = true; codeBuf = [] } else {
        inCode = false
        out.push(`<pre><code>${esc(codeBuf.join('\n'))}</code></pre>`)
      }
      i++; continue
    }
    if (inCode) { codeBuf.push(line); i++; continue }

    // 空行
    if (!line.trim()) { i++; continue }

    // 标题
    const h = line.match(/^(#{1,3})\s+(.+)$/)
    if (h) {
      const level = h[1].length + 1 // ## -> h3, ### -> h4 以下都收敛
      const text = h[2].trim()
      if (level <= 3) {
        const id = 'h-' + (toc.length + 1)
        toc.push({ id, text })
        out.push(`<h2 id="${id}">${inline(text)}</h2>`)
        i++; continue
      }
      out.push(`<h3>${inline(text)}</h3>`)
      i++; continue
    }

    // 表格
    if (/^\|.*\|$/.test(line.trim()) && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      const head = line.trim().slice(1, -1).split('|').map(c => c.trim())
      out.push('<table><thead><tr>' + head.map(c => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>')
      i += 2
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) {
        const cells = lines[i].trim().slice(1, -1).split('|').map(c => c.trim())
        out.push('<tr>' + cells.map(c => `<td>${inline(c)}</td>`).join('') + '</tr>')
        i++
      }
      out.push('</tbody></table>')
      continue
    }

    // 引用
    if (line.startsWith('> ')) {
      out.push(`<blockquote>${inline(line.slice(2))}</blockquote>`)
      i++; continue
    }

    // 有序列表
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ''))
        i++
      }
      out.push('<ol>' + items.map(t => `<li>${inline(t)}</li>`).join('') + '</ol>')
      continue
    }

    // 无序列表
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ''))
        i++
      }
      out.push('<ul>' + items.map(t => `<li>${inline(t)}</li>`).join('') + '</ul>')
      continue
    }

    // 段落
    const para: string[] = [line]
    i++
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|```|> |\d+\.\s|[-*]\s|\|)/.test(lines[i])) {
      para.push(lines[i]); i++
    }
    out.push(`<p>${inline(para.join(' '))}</p>`)
  }

  return { html: out.join('\n'), toc }
}
