import React, { useState, useRef, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Send, 
  Sparkles, 
  User, 
  Bot, 
  Settings, 
  Key,
  Trash2,
  Copy,
  Terminal,
  FileText,
  AlertCircle,
  Info,
  CheckCircle,
  MessageSquare
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ProjectFile } from '@/hooks/useProject';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  generatedFiles?: {
    fileName: string;
    content: string;
    fileType: ProjectFile['file_type'];
  }[];
}

interface ConsoleLog {
  id: string;
  type: 'log' | 'error' | 'warn' | 'info';
  message: string;
  timestamp: Date;
}

type AIProvider = 'openai' | 'deepseek' | 'anthropic';

interface EnhancedAIChatProps {
  onFileGenerated: (fileName: string, content: string, fileType: ProjectFile['file_type']) => void;
  currentProject: {
    id: string;
    name: string;
    files: ProjectFile[];
  } | null;
  className?: string;
}

const EnhancedAIChat: React.FC<EnhancedAIChatProps> = ({ 
  onFileGenerated, 
  currentProject,
  className 
}) => {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: `¡Hola! Soy tu asistente de código profesional. Puedo ayudarte a:

🎯 **Crear archivos nuevos**: "Crea un componente React para un botón" 
🔄 **Modificar código existente**: "Mejora el estilo del archivo header.css"
🐛 **Debuggear problemas**: "Hay un error en mi JavaScript, ayúdame"
🎨 **Generar estilos**: "Añade animaciones CSS a mi navbar"
📝 **Escribir documentación**: "Crea un README para este proyecto"

¿En qué proyecto estás trabajando hoy?`,
      timestamp: new Date(),
    }
  ]);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLog[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [showApiDialog, setShowApiDialog] = useState(false);
  const [aiProvider, setAiProvider] = useState<AIProvider>('openai');
  const [activeTab, setActiveTab] = useState('chat');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const consoleEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollConsoleToBottom = () => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    scrollConsoleToBottom();
  }, [consoleLogs]);

  // Load saved API configuration on mount
  useEffect(() => {
    const savedProvider = localStorage.getItem('preferred_ai_provider') as AIProvider;
    const savedApiKey = savedProvider ? localStorage.getItem(`${savedProvider}_api_key`) : null;
    
    if (savedProvider && savedApiKey) {
      setAiProvider(savedProvider);
      setApiKey(savedApiKey);
    }
  }, []);

  // Listen to console messages from preview iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'console') {
        const newLog: ConsoleLog = {
          id: Date.now().toString(),
          type: event.data.level,
          message: event.data.message,
          timestamp: new Date()
        };
        setConsoleLogs(prev => [...prev.slice(-49), newLog]); // Keep last 50 logs
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const getApiConfig = () => {
    switch (aiProvider) {
      case 'openai':
        return {
          url: 'https://api.openai.com/v1/chat/completions',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          model: 'gpt-4'
        };
      case 'deepseek':
        return {
          url: 'https://api.deepseek.com/v1/chat/completions',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          model: 'deepseek-coder'
        };
      case 'anthropic':
        return {
          url: 'https://api.anthropic.com/v1/messages',
          headers: {
            'x-api-key': apiKey,
            'Content-Type': 'application/json',
            'anthropic-version': '2023-06-01'
          },
          model: 'claude-3-sonnet-20240229'
        };
      default:
        throw new Error('Proveedor de IA no soportado');
    }
  };

  const generateCodeWithAI = async (prompt: string) => {
    if (!apiKey) {
      throw new Error('Por favor configura tu API Key primero');
    }

    try {
      const response = await fetch('https://sayfuueykbzruzqdfpry.supabase.co/functions/v1/ai-generate-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          prompt,
          provider: aiProvider,
          projectContext: currentProject ? {
            name: currentProject.name,
            files: currentProject.files.map(f => ({
              file_path: f.file_path,
              content: f.content,
              file_type: f.file_type
            }))
          } : undefined
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error en la API');
      }

      return await response.json();
    } catch (error) {
      console.error('AI Generation Error:', error);
      throw new Error(error instanceof Error ? error.message : 'Error al generar código');
    }
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsGenerating(true);

    try {
      const result = await generateCodeWithAI(inputValue);
      
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: result.explanation || '¡Archivos generados correctamente!',
        timestamp: new Date(),
        generatedFiles: result.files || []
      };

      setMessages(prev => [...prev, assistantMessage]);

      // Generate files
      if (result.files && result.files.length > 0) {
        result.files.forEach((file: any) => {
          onFileGenerated(file.fileName, file.content, file.fileType);
        });

        toast({
          title: "¡Archivos generados!",
          description: `Se ${result.files.length === 1 ? 'ha creado' : 'han creado'} ${result.files.length} archivo${result.files.length > 1 ? 's' : ''}`,
        });
      }

    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Lo siento, hubo un error: ${error instanceof Error ? error.message : 'Error desconocido'}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);

      toast({
        title: "Error",
        description: "No se pudo generar el código",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: '1',
        role: 'assistant',
        content: '¡Hola! Soy tu asistente de código profesional. ¿En qué puedo ayudarte?',
        timestamp: new Date(),
      }
    ]);
  };

  const clearConsole = () => {
    setConsoleLogs([]);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copiado",
      description: "Mensaje copiado al portapapeles",
    });
  };

  const getLogIcon = (type: ConsoleLog['type']) => {
    switch (type) {
      case 'error': return <AlertCircle className="w-4 h-4 text-destructive" />;
      case 'warn': return <AlertCircle className="w-4 h-4 text-warning" />;
      case 'info': return <Info className="w-4 h-4 text-info" />;
      default: return <CheckCircle className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getLogColor = (type: ConsoleLog['type']) => {
    switch (type) {
      case 'error': return 'text-destructive';
      case 'warn': return 'text-warning';
      case 'info': return 'text-info';
      default: return 'text-foreground';
    }
  };

  return (
    <div className={`h-full bg-transparent flex flex-col ${className}`}>
      {/* Modern Header */}
      <div className="p-3 border-b border-border/50 bg-background/80 backdrop-blur-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-sm">AI Code Assistant</h3>
              <p className="text-xs text-muted-foreground">
                {apiKey ? `Conectado con ${aiProvider.toUpperCase()}` : 'Configurar IA para empezar'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={clearChat} className="h-8 px-3 text-xs">
              <Trash2 className="w-3 h-3 mr-1" />
              Limpiar
            </Button>
            <Dialog open={showApiDialog} onOpenChange={setShowApiDialog}>
              <DialogTrigger asChild>
                <Button variant={apiKey ? "secondary" : "default"} size="sm" className="h-8 px-3 text-xs">
                  <Key className="w-3 h-3 mr-1" />
                  {apiKey ? 'Configurado' : 'Configurar IA'}
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Configurar IA</DialogTitle>
                  <DialogDescription>
                    Selecciona tu proveedor de IA e ingresa tu API Key para generar código.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="provider">Proveedor de IA</Label>
                    <Select value={aiProvider} onValueChange={(value: AIProvider) => setAiProvider(value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona un proveedor" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="openai">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded bg-green-500"></div>
                            OpenAI (GPT-4)
                          </div>
                        </SelectItem>
                        <SelectItem value="deepseek">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded bg-blue-500"></div>
                            DeepSeek Coder
                          </div>
                        </SelectItem>
                        <SelectItem value="anthropic">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded bg-orange-500"></div>
                            Anthropic (Claude)
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="apikey">API Key</Label>
                    <Input
                      id="apikey"
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={
                        aiProvider === 'openai' ? 'sk-...' :
                        aiProvider === 'deepseek' ? 'sk-...' :
                        'sk-ant-...'
                      }
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Tu API Key se guarda localmente y no se comparte
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      variant="outline"
                      onClick={() => setShowApiDialog(false)}
                      className="flex-1"
                    >
                      Cancelar
                    </Button>
                    <Button 
                      onClick={() => setShowApiDialog(false)}
                      className="flex-1"
                      disabled={!apiKey}
                    >
                      Guardar Configuración
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-muted/50 h-9">
            <TabsTrigger value="chat" className="flex items-center gap-2 text-xs h-7 data-[state=active]:bg-background">
              <MessageSquare className="w-3 h-3" />
              Chat AI
            </TabsTrigger>
            <TabsTrigger value="console" className="flex items-center gap-2 text-xs h-7 data-[state=active]:bg-background">
              <Terminal className="w-3 h-3" />
              Consola {consoleLogs.length > 0 && `(${consoleLogs.length})`}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <Tabs value={activeTab} className="flex-1 flex flex-col">
        <TabsContent value="chat" className="flex-1 flex flex-col mt-0">
          <ScrollArea className="flex-1 p-3">
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`flex gap-3 max-w-[85%] ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                      message.role === 'user' 
                        ? 'bg-primary text-primary-foreground shadow-sm' 
                        : 'bg-gradient-primary text-white shadow-sm'
                    }`}>
                      {message.role === 'user' ? <User className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
                    </div>
                    
                    <div className={`rounded-lg p-3 shadow-sm backdrop-blur-sm ${
                      message.role === 'user' 
                        ? 'bg-primary text-primary-foreground' 
                        : 'bg-card/80 border border-border/50 text-foreground'
                    }`}>
                      <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                      
                      {message.generatedFiles && message.generatedFiles.length > 0 && (
                        <div className="mt-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4" />
                            <span className="text-xs font-medium">Archivos generados:</span>
                          </div>
                          {message.generatedFiles.map((file, index) => (
                            <Badge key={index} variant="secondary" className="text-xs">
                              {file.fileName} ({file.fileType.toUpperCase()})
                            </Badge>
                          ))}
                        </div>
                      )}
                      
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-xs opacity-70">
                          {message.timestamp.toLocaleTimeString()}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-4 w-4 p-0 opacity-50 hover:opacity-100"
                          onClick={() => copyToClipboard(message.content)}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              
              {isGenerating && (
                <div className="flex gap-3 justify-start">
                  <div className="w-7 h-7 rounded-full bg-gradient-primary flex items-center justify-center shadow-sm">
                    <Bot className="w-3 h-3 text-white" />
                  </div>
                  <div className="bg-card/80 border border-border/50 rounded-lg p-3 shadow-sm backdrop-blur-sm">
                    <div className="flex items-center gap-2">
                      <div className="animate-spin w-4 h-4 border-2 border-primary border-t-transparent rounded-full"></div>
                      <span className="text-sm text-foreground">Generando código...</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div ref={messagesEndRef} />
          </ScrollArea>
        </TabsContent>

        <TabsContent value="console" className="flex-1 flex flex-col mt-0">
          <div className="p-3 border-b border-border/50 flex items-center justify-between bg-muted/20">
            <span className="text-xs text-muted-foreground font-medium">
              {consoleLogs.length} mensaje{consoleLogs.length !== 1 ? 's' : ''}
            </span>
            <Button variant="ghost" size="sm" onClick={clearConsole} className="h-6 px-2 text-xs hover:bg-accent/50">
              <Trash2 className="w-3 h-3 mr-1" />
              Limpiar
            </Button>
          </div>
          
          <ScrollArea className="flex-1 p-2">
            <div className="space-y-1">
              {consoleLogs.length === 0 ? (
                <div className="text-center text-muted-foreground text-sm py-8">
                  No hay mensajes de consola
                </div>
              ) : (
                consoleLogs.map((log) => (
                  <div key={log.id} className="flex items-start gap-2 p-2 rounded text-xs hover:bg-accent/50">
                    {getLogIcon(log.type)}
                    <div className="flex-1 min-w-0">
                      <div className={`font-mono ${getLogColor(log.type)}`}>
                        {log.message}
                      </div>
                      <div className="text-muted-foreground text-xs mt-1">
                        {log.timestamp.toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div ref={consoleEndRef} />
          </ScrollArea>
        </TabsContent>
      </Tabs>

      {/* Enhanced Input Section */}
      <div className="p-4 border-t border-border/50 bg-background/80 backdrop-blur-sm">
        <div className="space-y-3">
          {!apiKey && (
            <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span className="text-sm text-amber-700 dark:text-amber-300">
                Configura tu API Key para empezar a generar código
              </span>
            </div>
          )}
          
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Input
                ref={inputRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={apiKey ? "Describe qué quieres crear o modificar..." : "Configura tu API Key primero..."}
                disabled={isGenerating || !apiKey}
                className="pr-16 text-sm bg-background border-border/50 focus:border-primary/50 placeholder:text-muted-foreground/60 h-11"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <div className="text-xs text-muted-foreground">
                  {inputValue.length}/1000
                </div>
              </div>
            </div>
            <Button 
              onClick={handleSendMessage} 
              disabled={!inputValue.trim() || isGenerating || !apiKey}
              className="px-4 h-11 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 shadow-lg"
            >
              {isGenerating ? (
                <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>
          
          {currentProject && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/30 px-3 py-2 rounded-lg">
              <FileText className="w-3 h-3" />
              <span>Proyecto activo: <span className="font-medium text-foreground">{currentProject.name}</span></span>
              <Badge variant="secondary" className="text-xs px-2 py-0">
                {currentProject.files.length} archivos
              </Badge>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EnhancedAIChat;