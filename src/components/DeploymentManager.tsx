import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { 
  Rocket, 
  Settings, 
  ExternalLink, 
  CheckCircle, 
  XCircle, 
  Clock,
  AlertCircle,
  Eye,
  Globe
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface DeploymentConfig {
  id: string;
  provider: string;
  config: any;
  auto_deploy: boolean;
  branch: string;
  build_command: string;
  output_directory: string;
  environment_variables: any;
}

interface Deployment {
  id: string;
  status: string;
  deploy_url: string | null;
  build_logs: string | null;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

interface DeploymentManagerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
}

export const DeploymentManager: React.FC<DeploymentManagerProps> = ({
  open,
  onOpenChange,
  projectId,
  projectName
}) => {
  const { toast } = useToast();
  const [config, setConfig] = useState<DeploymentConfig | null>(null);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [provider, setProvider] = useState('vercel');
  const [autoDeploy, setAutoDeploy] = useState(true);
  const [branch, setBranch] = useState('main');
  const [buildCommand, setBuildCommand] = useState('npm run build');
  const [outputDirectory, setOutputDirectory] = useState('dist');
  const [envVars, setEnvVars] = useState<Record<string, string>>({});
  const [newEnvKey, setNewEnvKey] = useState('');
  const [newEnvValue, setNewEnvValue] = useState('');

  // Load deployment config and history
  useEffect(() => {
    if (open && projectId) {
      loadDeploymentData();
    }
  }, [open, projectId]);

  const loadDeploymentData = async () => {
    setLoading(true);
    try {
      // Load config
      const { data: configData, error: configError } = await supabase
        .from('deployment_configs')
        .select('*')
        .eq('project_id', projectId)
        .single();

      if (configData) {
        setConfig(configData);
        setProvider(configData.provider);
        setAutoDeploy(configData.auto_deploy);
        setBranch(configData.branch);
        setBuildCommand(configData.build_command);
        setOutputDirectory(configData.output_directory);
        setEnvVars((configData.environment_variables as Record<string, string>) || {});
      } else if (configError && configError.code !== 'PGRST116') {
        console.error('Error loading config:', configError);
      }

      // Load deployment history
      const { data: deploymentsData, error: deploymentsError } = await supabase
        .from('deployments')
        .select('*')
        .eq('project_id', projectId)
        .order('started_at', { ascending: false })
        .limit(10);

      if (deploymentsData) {
        setDeployments(deploymentsData);
      } else if (deploymentsError) {
        console.error('Error loading deployments:', deploymentsError);
      }
    } catch (error) {
      console.error('Error loading deployment data:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async () => {
    setSaving(true);
    try {
      const configData = {
        project_id: projectId,
        provider,
        auto_deploy: autoDeploy,
        branch,
        build_command: buildCommand,
        output_directory: outputDirectory,
        environment_variables: envVars,
        config: {}
      };

      const { error } = await supabase
        .from('deployment_configs')
        .upsert(configData);

      if (error) {
        throw error;
      }

      toast({
        title: "Configuración guardada",
        description: "La configuración de deployment se ha guardado correctamente"
      });

      await loadDeploymentData();
    } catch (error) {
      console.error('Error saving config:', error);
      toast({
        title: "Error",
        description: "No se pudo guardar la configuración de deployment",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const triggerDeployment = async () => {
    try {
      // Create a new deployment record
      const { error } = await supabase
        .from('deployments')
        .insert({
          project_id: projectId,
          deployment_config_id: config?.id,
          status: 'pending'
        });

      if (error) {
        throw error;
      }

      toast({
        title: "Deployment iniciado",
        description: "El deployment se ha iniciado correctamente"
      });

      await loadDeploymentData();
    } catch (error) {
      console.error('Error triggering deployment:', error);
      toast({
        title: "Error",
        description: "No se pudo iniciar el deployment",
        variant: "destructive"
      });
    }
  };

  const addEnvVar = () => {
    if (newEnvKey && newEnvValue) {
      setEnvVars(prev => ({
        ...prev,
        [newEnvKey]: newEnvValue
      }));
      setNewEnvKey('');
      setNewEnvValue('');
    }
  };

  const removeEnvVar = (key: string) => {
    setEnvVars(prev => {
      const newVars = { ...prev };
      delete newVars[key];
      return newVars;
    });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'pending':
      case 'building':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return <AlertCircle className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'failed':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'pending':
      case 'building':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Rocket className="h-5 w-5" />
            Deployment - {projectName}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="config" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="config">Configuración</TabsTrigger>
            <TabsTrigger value="history">Historial</TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              {/* Provider Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Proveedor</label>
                <Select value={provider} onValueChange={setProvider}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vercel">Vercel</SelectItem>
                    <SelectItem value="netlify">Netlify</SelectItem>
                    <SelectItem value="github-pages">GitHub Pages</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Branch */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Rama</label>
                <Input 
                  value={branch} 
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="main"
                />
              </div>

              {/* Build Command */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Comando de Build</label>
                <Input 
                  value={buildCommand} 
                  onChange={(e) => setBuildCommand(e.target.value)}
                  placeholder="npm run build"
                />
              </div>

              {/* Output Directory */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Directorio de Salida</label>
                <Input 
                  value={outputDirectory} 
                  onChange={(e) => setOutputDirectory(e.target.value)}
                  placeholder="dist"
                />
              </div>
            </div>

            {/* Auto Deploy Toggle */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="auto-deploy"
                checked={autoDeploy}
                onChange={(e) => setAutoDeploy(e.target.checked)}
                className="rounded border-border"
              />
              <label htmlFor="auto-deploy" className="text-sm font-medium">
                Deploy automático en cada cambio
              </label>
            </div>

            <Separator />

            {/* Environment Variables */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Variables de Entorno</h3>
              
              {/* Add new env var */}
              <div className="flex gap-2">
                <Input
                  placeholder="VARIABLE_NAME"
                  value={newEnvKey}
                  onChange={(e) => setNewEnvKey(e.target.value)}
                />
                <Input
                  placeholder="valor"
                  type="password"
                  value={newEnvValue}
                  onChange={(e) => setNewEnvValue(e.target.value)}
                />
                <Button onClick={addEnvVar} variant="outline">
                  Añadir
                </Button>
              </div>

              {/* Existing env vars */}
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {Object.entries(envVars).map(([key, value]) => (
                  <div key={key} className="flex items-center gap-2 p-2 border rounded">
                    <span className="font-mono text-sm">{key}</span>
                    <span className="text-muted-foreground">=</span>
                    <span className="text-sm">••••••••</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeEnvVar(key)}
                      className="ml-auto text-red-500 hover:text-red-700"
                    >
                      ×
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-between">
              <Button onClick={saveConfig} disabled={saving}>
                <Settings className="h-4 w-4 mr-2" />
                {saving ? 'Guardando...' : 'Guardar Configuración'}
              </Button>
              
              <Button onClick={triggerDeployment} disabled={!config}>
                <Rocket className="h-4 w-4 mr-2" />
                Deploy Ahora
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="history">
            <ScrollArea className="h-96">
              <div className="space-y-4">
                {deployments.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Rocket className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No hay deployments aún</p>
                  </div>
                ) : (
                  deployments.map((deployment) => (
                    <Card key={deployment.id} className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(deployment.status)}
                          <Badge className={getStatusColor(deployment.status)}>
                            {deployment.status}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            {new Date(deployment.started_at).toLocaleString()}
                          </span>
                        </div>
                        
                        {deployment.deploy_url && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={deployment.deploy_url} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="h-4 w-4 mr-1" />
                              Ver Deploy
                            </a>
                          </Button>
                        )}
                      </div>

                      {deployment.error_message && (
                        <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 rounded text-sm text-red-600 dark:text-red-400">
                          {deployment.error_message}
                        </div>
                      )}

                      {deployment.build_logs && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-sm text-muted-foreground">
                            Ver logs de build
                          </summary>
                          <pre className="mt-2 p-2 bg-gray-50 dark:bg-gray-900 rounded text-xs overflow-x-auto">
                            {deployment.build_logs}
                          </pre>
                        </details>
                      )}
                    </Card>
                  ))
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
