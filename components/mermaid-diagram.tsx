'use client'

import { useEffect, useId, useState } from 'react'

type MermaidDiagramProps = {
  source: string
}

function quoteFlowchartNodeLabels(source: string) {
  if (!/^\s*(?:flowchart|graph)\b/im.test(source)) return source

  return source.replace(/\b([A-Za-z_][A-Za-z0-9_-]*)\[([^\]\n]*)\]/g, (match, nodeId: string, label: string) => {
    if (!/[(){}\[\]<>|]/.test(label) || (label.trim().startsWith('"') && label.trim().endsWith('"'))) return match
    return `${nodeId}["${label.replace(/"/g, '#quot;')}"]`
  })
}

export function MermaidDiagram({ source }: MermaidDiagramProps) {
  const reactId = useId()
  const [svg, setSvg] = useState('')
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    let isCurrent = true
    setSvg('')
    setHasError(false)

    void import('mermaid')
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: {
            background: '#ffffff',
            primaryColor: '#eaf4fd',
            primaryTextColor: '#102a43',
            primaryBorderColor: '#7fb5e2',
            secondaryColor: '#e6f6f9',
            secondaryTextColor: '#102a43',
            secondaryBorderColor: '#5bbad4',
            tertiaryColor: '#f4f8fc',
            tertiaryTextColor: '#102a43',
            tertiaryBorderColor: '#a9c9e4',
            lineColor: '#5b7086',
            textColor: '#102a43',
            titleColor: '#102a43',
            edgeLabelBackground: '#ffffff',
            fontFamily: 'Arial, sans-serif',
            fontSize: '18px',
          },
        })
        const renderId = `chatbot-diagram-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`
        const renderableSource = quoteFlowchartNodeLabels(source)
        return mermaid.render(renderId, renderableSource)
      })
      .then(({ svg: renderedSvg }) => {
        if (isCurrent) setSvg(renderedSvg)
      })
      .catch(() => {
        if (isCurrent) setHasError(true)
      })

    return () => {
      isCurrent = false
    }
  }, [reactId, source])

  if (hasError) {
    return (
      <div className="chatbot-diagram-error" role="status">
        <p>This diagram could not be rendered. You can still copy its Mermaid source:</p>
        <pre><code>{source}</code></pre>
      </div>
    )
  }

  if (!svg) return <div className="chatbot-diagram-loading" role="status">Rendering diagram…</div>

  return (
    <div className="chatbot-diagram" role="img" aria-label="Rendered diagram">
      <div dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  )
}
