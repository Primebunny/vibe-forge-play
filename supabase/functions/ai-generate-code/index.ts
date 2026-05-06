import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface GenerateRequest {
  prompt: string;
  provider: 'openai' | 'deepseek' | 'anthropic';
  projectContext?: {
    name: string;
    files: Array<{
      file_path: string;
      content: string;
      file_type: string;
    }>;
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { prompt, provider = 'openai', projectContext }: GenerateRequest = await req.json();
    
    // Get API key from Authorization header
    const authHeader = req.headers.get('Authorization');
    const apiKey = authHeader?.replace('Bearer ', '');
    
    if (!apiKey) {
      throw new Error('API key required. Please configure your AI provider API key.');
    }

    const contextInfo = projectContext ? `
Contexto del proyecto:
- Nombre: ${projectContext.name}
- Archivos existentes: ${projectContext.files.map(f => f.file_path).join(', ')}

Archivos del proyecto actual:
${projectContext.files.map(file => `
## ${file.file_path} (${file.file_type})
\`\`\`${file.file_type}
${file.content.slice(0, 500)}${file.content.length > 500 ? '...' : ''}
\`\`\`
`).join('\n')}
` : '';

    const systemPrompt = `Eres un desarrollador experto que ayuda a crear y modificar archivos de código para proyectos web modernos.

${contextInfo}

INSTRUCCIONES:
1. Analiza el contexto del proyecto y la solicitud del usuario
2. Si el usuario quiere crear un archivo nuevo, genera el código completo y optimizado
3. Si quiere modificar código existente, haz los cambios específicos solicitados
4. Usa las mejores prácticas de desarrollo web moderno
5. Para React, usa TypeScript, componentes funcionales y hooks
6. Para CSS, usa Tailwind CSS y técnicas modernas
7. Para JavaScript, usa ES6+ y buenas prácticas
8. Incluye comentarios explicativos cuando sea útil

FORMATO DE RESPUESTA:
Responde ÚNICAMENTE con un JSON válido sin texto adicional:

{
  "explanation": "Explicación clara de qué hiciste y por qué",
  "files": [
    {
      "fileName": "ruta/del/archivo.tsx", 
      "content": "código del archivo completo",
      "fileType": "tsx"
    }
  ]
}

Los tipos válidos son: html, css, js, tsx, ts, json, md`;

    // Configure API endpoint and model based on provider
    let apiUrl: string;
    let headers: Record<string, string>;
    let body: any;

    switch (provider) {
      case 'openai':
        apiUrl = 'https://api.openai.com/v1/chat/completions';
        headers = {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        };
        body = {
          model: 'gpt-4.1-2025-04-14',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 4000,
        };
        break;

      case 'deepseek':
        apiUrl = 'https://api.deepseek.com/v1/chat/completions';
        headers = {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        };
        body = {
          model: 'deepseek-coder',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 4000,
        };
        break;

      case 'anthropic':
        apiUrl = 'https://api.anthropic.com/v1/messages';
        headers = {
          'x-api-key': apiKey,
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01'
        };
        body = {
          model: 'claude-3-5-sonnet-20241022',
          max_tokens: 4000,
          messages: [
            { role: 'user', content: `${systemPrompt}\n\nUser request: ${prompt}` }
          ]
        };
        break;

      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`API error (${response.status}): ${errorData}`);
    }

    const data = await response.json();
    
    // Extract content based on provider
    let content: string;
    if (provider === 'anthropic') {
      content = data.content[0].text;
    } else {
      content = data.choices[0].message.content;
    }
    
    try {
      // Extract JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No valid JSON found in AI response');
      }
      
      const result = JSON.parse(jsonMatch[0]);
      
      // Validate response structure
      if (!result.explanation || !Array.isArray(result.files)) {
        throw new Error('Invalid response structure from AI');
      }
      
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
      
    } catch (parseError) {
      console.error('Parse error:', parseError);
      return new Response(JSON.stringify({ 
        error: 'Failed to parse AI response',
        details: parseError.message 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

  } catch (error) {
    console.error('Error in ai-generate-code function:', error);
    return new Response(JSON.stringify({ 
      error: error.message || 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});