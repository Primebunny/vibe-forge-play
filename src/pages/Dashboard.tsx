import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { 
  Plus, 
  LogOut, 
  Code, 
  Calendar, 
  Globe, 
  Github,
  Settings,
  Trash2,
  Eye,
  Key,
  Brain
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Project {
  id: string;
  name: string;
  description: string;
  is_public: boolean;
  template_type: string;
  deployed_url: string | null;
  github_repo: string | null;
  created_at: string;
  updated_at: string;
}

interface Profile {
  id: string;
  display_name: string;
  email: string;
  avatar_url: string;
  plan: string;
}

const Dashboard = () => {
  const { user, signOut, loading } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectDescription, setNewProjectDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isApiDialogOpen, setIsApiDialogOpen] = useState(false);
  const [apiProvider, setApiProvider] = useState("");
  const [apiKey, setApiKey] = useState("");
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) {
      fetchProjects();
      fetchProfile();
    }
  }, [user]);

  const fetchProfile = async () => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user?.id)
        .single();

      if (error) throw error;
      setProfile(data);
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  };

  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("user_id", user?.id)
        .order("updated_at", { ascending: false });

      if (error) throw error;
      setProjects(data || []);
    } catch (error) {
      console.error("Error fetching projects:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los proyectos",
        variant: "destructive",
      });
    }
  };

  const createProject = async () => {
    if (!newProjectName.trim()) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("projects")
        .insert({
          name: newProjectName,
          description: newProjectDescription,
          user_id: user?.id,
          template_type: "react",
        })
        .select()
        .single();

      if (error) throw error;

      // Create default files for the project
      const defaultFiles = [
        {
          project_id: data.id,
          file_path: "src/App.tsx",
          content: `import React from 'react';

function App() {
  return (
    <div className="App">
      <header className="App-header">
        <h1>¡Hola desde ${newProjectName}!</h1>
        <p>Tu nueva aplicación React está lista.</p>
      </header>
    </div>
  );
}

export default App;`,
          file_type: "typescript",
        },
        {
          project_id: data.id,
          file_path: "src/index.css",
          content: `body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
    'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue',
    sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.App {
  text-align: center;
}

.App-header {
  background-color: #282c34;
  padding: 20px;
  color: white;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}`,
          file_type: "css",
        },
        {
          project_id: data.id,
          file_path: "package.json",
          content: `{
  "name": "${newProjectName.toLowerCase().replace(/\s+/g, '-')}",
  "version": "0.1.0",
  "private": true,
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "scripts": {
    "start": "react-scripts start",
    "build": "react-scripts build",
    "test": "react-scripts test",
    "eject": "react-scripts eject"
  },
  "browserslist": {
    "production": [
      ">0.2%",
      "not dead",
      "not op_mini all"
    ],
    "development": [
      "last 1 chrome version",
      "last 1 firefox version",
      "last 1 safari version"
    ]
  }
}`,
          file_type: "json",
        },
      ];

      await supabase.from("project_files").insert(defaultFiles);

      setProjects([data, ...projects]);
      setNewProjectName("");
      setNewProjectDescription("");
      setIsCreateDialogOpen(false);
      
      toast({
        title: "¡Proyecto creado!",
        description: `${newProjectName} ha sido creado exitosamente.`,
      });

      // Navigate to the editor
      navigate(`/project/${data.id}`);
    } catch (error) {
      console.error("Error creating project:", error);
      toast({
        title: "Error",
        description: "No se pudo crear el proyecto",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const deleteProject = async (projectId: string) => {
    try {
      const { error } = await supabase
        .from("projects")
        .delete()
        .eq("id", projectId);

      if (error) throw error;

      setProjects(projects.filter(p => p.id !== projectId));
      toast({
        title: "Proyecto eliminado",
        description: "El proyecto ha sido eliminado exitosamente.",
      });
    } catch (error) {
      console.error("Error deleting project:", error);
      toast({
        title: "Error",
        description: "No se pudo eliminar el proyecto",
        variant: "destructive",
      });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const saveApiConfig = () => {
    if (apiProvider && apiKey) {
      localStorage.setItem(`${apiProvider}_api_key`, apiKey);
      localStorage.setItem('preferred_ai_provider', apiProvider);
      toast({
        title: "Configuración guardada",
        description: `API key de ${apiProvider} configurada correctamente`,
      });
      setIsApiDialogOpen(false);
      setApiKey("");
    }
  };

  const getProviderName = (provider: string) => {
    const names: Record<string, string> = {
      'openai': 'OpenAI',
      'anthropic': 'Anthropic',
      'deepseek': 'DeepSeek'
    };
    return names[provider] || provider;
  };

  const hasApiKeys = () => {
    return localStorage.getItem('openai_api_key') || 
           localStorage.getItem('anthropic_api_key') || 
           localStorage.getItem('deepseek_api_key');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-2xl font-bold">Lovable Clone</h1>
            <Badge variant="secondary">{profile?.plan || "free"}</Badge>
          </div>
          
          <div className="flex items-center space-x-4">
            <Dialog open={isApiDialogOpen} onOpenChange={setIsApiDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="flex items-center gap-2">
                  <Brain className="h-4 w-4" />
                  <span className="hidden sm:inline">AI Config</span>
                  {hasApiKeys() && (
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  )}
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Configurar API de IA</DialogTitle>
                  <DialogDescription>
                    Configura tu API key para generar código con IA
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="api-provider">Proveedor de IA</Label>
                    <Select value={apiProvider} onValueChange={setApiProvider}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona un proveedor" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="openai">OpenAI (GPT-4)</SelectItem>
                        <SelectItem value="anthropic">Anthropic (Claude)</SelectItem>
                        <SelectItem value="deepseek">DeepSeek</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label htmlFor="api-key">API Key</Label>
                    <Input
                      id="api-key"
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="Ingresa tu API key"
                    />
                  </div>
                  
                  <div className="flex space-x-2">
                    <Button 
                      onClick={saveApiConfig} 
                      disabled={!apiProvider || !apiKey}
                      className="flex-1"
                    >
                      <Key className="mr-2 h-4 w-4" />
                      Guardar
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => setIsApiDialogOpen(false)}
                    >
                      Cancelar
                    </Button>
                  </div>
                  
                  {hasApiKeys() && (
                    <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
                      <p className="text-sm text-green-700">
                        ✓ Configuración activa: {getProviderName(localStorage.getItem('preferred_ai_provider') || '')}
                      </p>
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>
            
            <Avatar>
              <AvatarImage src={profile?.avatar_url} />
              <AvatarFallback>
                {profile?.display_name?.charAt(0) || user.email?.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="text-sm">
              <p className="font-medium">{profile?.display_name || "Usuario"}</p>
              <p className="text-muted-foreground">{user.email}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold">Mis Proyectos</h2>
            <p className="text-muted-foreground">
              Crea y gestiona tus aplicaciones web
            </p>
          </div>
          
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nuevo Proyecto
          </Button>
        </div>

        {/* Create Project Form */}
        {isCreateDialogOpen && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Crear Nuevo Proyecto</CardTitle>
              <CardDescription>
                Configura tu nuevo proyecto web
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="project-name">Nombre del Proyecto</Label>
                <Input
                  id="project-name"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="Mi Aplicación Web"
                />
              </div>
              
              <div>
                <Label htmlFor="project-description">Descripción</Label>
                <Input
                  id="project-description"
                  value={newProjectDescription}
                  onChange={(e) => setNewProjectDescription(e.target.value)}
                  placeholder="Una descripción breve de tu proyecto"
                />
              </div>
              
              <div className="flex space-x-2">
                <Button 
                  onClick={createProject} 
                  disabled={isLoading || !newProjectName.trim()}
                >
                  {isLoading ? "Creando..." : "Crear Proyecto"}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setIsCreateDialogOpen(false)}
                >
                  Cancelar
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => (
            <Card key={project.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{project.name}</CardTitle>
                    <CardDescription>
                      {project.description || "Sin descripción"}
                    </CardDescription>
                  </div>
                  <Badge variant={project.is_public ? "default" : "secondary"}>
                    {project.is_public ? "Público" : "Privado"}
                  </Badge>
                </div>
              </CardHeader>
              
              <CardContent>
                <div className="flex items-center text-sm text-muted-foreground mb-4">
                  <Calendar className="mr-1 h-3 w-3" />
                  {new Date(project.created_at).toLocaleDateString()}
                  <Separator orientation="vertical" className="mx-2 h-4" />
                  <Code className="mr-1 h-3 w-3" />
                  {project.template_type}
                </div>
                
                <div className="flex space-x-2">
                  <Button 
                    size="sm" 
                    onClick={() => navigate(`/project/${project.id}`)}
                    className="flex-1"
                  >
                    <Code className="mr-2 h-4 w-4" />
                    Editar
                  </Button>
                  
                  {project.deployed_url && (
                    <Button size="sm" variant="outline">
                      <Globe className="h-4 w-4" />
                    </Button>
                  )}
                  
                  {project.github_repo && (
                    <Button size="sm" variant="outline">
                      <Github className="h-4 w-4" />
                    </Button>
                  )}
                  
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => deleteProject(project.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {projects.length === 0 && !isCreateDialogOpen && (
          <div className="text-center py-12">
            <Code className="mx-auto h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 text-lg font-semibold">No tienes proyectos</h3>
            <p className="text-muted-foreground">
              Crea tu primer proyecto para empezar a desarrollar
            </p>
            <Button className="mt-4" onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Crear Primer Proyecto
            </Button>
          </div>
        )}
      </main>
    </div>
  );
};

export default Dashboard;