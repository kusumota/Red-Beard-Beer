// Red Beard Beer: janela que mostra public\index.html com o WebView2 do Windows e lê/grava os arquivos em dados\.
// Não abre porta nem servidor: os arquivos são entregues à página dentro do próprio processo.
using System;using System.Collections.Generic;using System.Diagnostics;using System.Drawing;using System.IO;using System.Reflection;using System.Runtime.CompilerServices;using System.Runtime.InteropServices;using System.Security.Cryptography;using System.Text;using System.Threading;using System.Windows.Forms;using Microsoft.Web.WebView2.Core;using Microsoft.Web.WebView2.WinForms;
[assembly:AssemblyTitle("Red Beard Beer")][assembly:AssemblyProduct("Red Beard Beer")][assembly:AssemblyVersion("1.10.0.0")]
static class Principal{
  public static string Raiz,Dados,Navegador;
  [DllImport("user32.dll")]static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")]static extern bool ShowWindow(IntPtr h,int n);
  [DllImport("user32.dll")]static extern bool IsIconic(IntPtr h);
  [STAThread]static void Main(){
    string b=AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'),fora=Environment.GetEnvironmentVariable("REDBEARD_DADOS");
    // instalado: arquivos em app\ e receitas em %APPDATA%; na pasta do projeto: tudo ao lado do .exe
    bool instalado=Directory.Exists(Path.Combine(b,"app","public"));
    Raiz=instalado?Path.Combine(b,"app"):b;
    Dados=!string.IsNullOrEmpty(fora)?Path.GetFullPath(fora):instalado?Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),"Red Beard Beer","dados"):Path.Combine(b,"dados");
    Navegador=!string.IsNullOrEmpty(fora)?Dados+".navegador":Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Red Beard Beer",instalado?"navegador":"navegador-projeto");
    AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{string f=Path.Combine(Raiz,"lib",new AssemblyName(e.Name).Name+".dll");return File.Exists(f)?Assembly.LoadFrom(f):null;};
    Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
    // duas janelas sobre os mesmos dados gravariam uma por cima da outra
    bool nova;string id;using(var h=SHA256.Create())id=BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(Dados.ToLowerInvariant()))).Replace("-","").Substring(0,24);
    using(var m=new Mutex(true,"RedBeardBeer-"+id,out nova)){
      if(!nova){Mostrar();return;}
      try{Directory.CreateDirectory(Dados);Abrir();}catch(Exception e){Janela_Erro(e);}
      GC.KeepAlive(m);
    }
  }
  static void Mostrar(){int eu=Process.GetCurrentProcess().Id;foreach(var p in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName))if(p.Id!=eu&&p.MainWindowHandle!=IntPtr.Zero){if(IsIconic(p.MainWindowHandle))ShowWindow(p.MainWindowHandle,9);SetForegroundWindow(p.MainWindowHandle);}}
  public static void Janela_Erro(Exception e){MessageBox.Show("Não consegui abrir o Red Beard Beer.\n\n"+e.Message,"Red Beard Beer",MessageBoxButtons.OK,MessageBoxIcon.Error);}
  // separado para que as bibliotecas de lib\ só sejam procuradas depois do AssemblyResolve
  [MethodImpl(MethodImplOptions.NoInlining)]static void Abrir(){Application.Run(new Janela());}
}
class Janela:Form{
  const string Origem="https://redbeard.invalid/"; // endereço interno, nunca vai para a rede
  static readonly HashSet<string> Colecoes=new HashSet<string>{"recipes","grain","hop","yeast","misc","water","equip","mash","style","carb","age","opts"};
  static readonly HashSet<string> BeerSmith=new HashSet<string>{"Recipe","Grain","Hops","Yeast","Misc","Water","Equipment","Mash","Style","Carbonation","Age"};
  static readonly Dictionary<string,string> Tipos=new Dictionary<string,string>{{".html","text/html; charset=utf-8"},{".js","text/javascript; charset=utf-8"},{".css","text/css; charset=utf-8"},{".png","image/png"},{".ico","image/x-icon"}};
  static readonly Encoding Utf8=new UTF8Encoding(false);
  readonly WebView2 web=new WebView2();readonly System.Windows.Forms.Timer limite=new System.Windows.Forms.Timer{Interval=4000};bool pronta,podeFechar,pendente;
  public Janela(){
    AutoScaleMode=AutoScaleMode.Dpi;AutoScaleDimensions=new SizeF(96,96);
    Text="Red Beard Beer";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);BackColor=Color.FromArgb(13,13,15);
    float k;using(var g=CreateGraphics())k=g.DpiX/96f;var area=Screen.PrimaryScreen.WorkingArea;
    AutoScaleMode=AutoScaleMode.None;Size=new Size(Math.Min((int)(1380*k),area.Width),Math.Min((int)(880*k),area.Height));MinimumSize=new Size((int)(700*k),(int)(480*k));StartPosition=FormStartPosition.CenterScreen;WindowState=FormWindowState.Maximized;
    web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;Controls.Add(web);
    limite.Tick+=delegate{
      limite.Stop();
      // a tela não respondeu: com guia não salva, só fecha se a pessoa confirmar
      if(pendente&&MessageBox.Show(this,"Há alterações que ainda não foram salvas e a tela está demorando para responder.\n\nFechar mesmo assim e perder essas alterações?",Text,MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
      podeFechar=true;Close();};Load+=delegate{Iniciar();};FormClosing+=Fechando;
  }
  async void Iniciar(){
    try{
      CoreWebView2Environment.SetLoaderDllFolderPath(Path.Combine(Principal.Raiz,"lib"));
      var amb=await CoreWebView2Environment.CreateAsync(null,Principal.Navegador,new CoreWebView2EnvironmentOptions{Language="pt-BR"});
      await web.EnsureCoreWebView2Async(amb);var c=web.CoreWebView2;
      c.Settings.IsStatusBarEnabled=false;c.Settings.IsPasswordAutosaveEnabled=false;c.Settings.IsGeneralAutofillEnabled=false;
      c.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
      c.WebResourceRequested+=(s,e)=>{if(e.Request.Uri.StartsWith("blob:")||e.Request.Uri.StartsWith("data:"))return;e.Response=Arquivo(amb,e.Request.Uri);};
      c.NavigationStarting+=(s,e)=>{if(!e.Uri.StartsWith(Origem,StringComparison.Ordinal))e.Cancel=true;};c.ContentLoading+=(s,e)=>{pronta=pendente=false;};
      c.NavigationCompleted+=(s,e)=>{if(e.IsSuccess)pronta=true;};c.NewWindowRequested+=(s,e)=>{e.Handled=true;};
      c.WebMessageReceived+=(s,e)=>{if(e.Source.StartsWith(Origem,StringComparison.Ordinal))Receber(e.TryGetWebMessageAsString());};
      c.ProcessFailed+=(s,e)=>{if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)c.Reload();};
      c.Navigate(Origem+"index.html");
    }catch(WebView2RuntimeNotFoundException){Principal.Janela_Erro(new Exception("Falta o componente WebView2 do Windows. Instale o \"WebView2 Runtime\" no site da Microsoft e abra de novo."));podeFechar=true;Close();}
    catch(Exception e){Principal.Janela_Erro(e);podeFechar=true;Close();}
  }
  static CoreWebView2WebResourceResponse Arquivo(CoreWebView2Environment amb,string uri){
    try{
      if(uri.StartsWith(Origem,StringComparison.Ordinal)){
        string raiz=Path.Combine(Principal.Raiz,"public")+"\\",f=Path.GetFullPath(raiz+Uri.UnescapeDataString(new Uri(uri).AbsolutePath).TrimStart('/').Replace('/','\\')),tipo;
        if(f.StartsWith(raiz,StringComparison.OrdinalIgnoreCase)&&Tipos.TryGetValue(Path.GetExtension(f).ToLowerInvariant(),out tipo)&&File.Exists(f))
          // sem cache: durante o desenvolvimento, F5 mostra a alteração na hora
          return amb.CreateWebResourceResponse(new MemoryStream(File.ReadAllBytes(f)),200,"OK","Content-Type: "+tipo+"\nCache-Control: no-store\nX-Content-Type-Options: nosniff");
      }
    }catch(Exception e){if(!(e is IOException||e is ArgumentException||e is NotSupportedException||e is UnauthorizedAccessException))throw;}
    return amb.CreateWebResourceResponse(null,404,"Nao encontrado","");
  }
  void Receber(string m){
    string[] p=m.Split(new[]{'\n'},4);if(p.Length<4)return;string id=p[0],nome=p[2],r=null;
    try{
      switch(p[1]){
        case "ler":r=Ler(Caminho(nome),Utf8);break;
        case "lercopia":r=Ler(Caminho(nome)+".bak",Utf8);break;
        case "gravar":Gravar(Caminho(nome),p[3]);r="";break;
        case "beersmith":if(!BeerSmith.Contains(nome))throw new Exception("nome inválido");r=LerBeerSmith(nome+".bsmx");break;
        case "pendente":pendente=nome=="1";r="";break;
        case "esperar":limite.Stop();r="";break;
        case "fechar":limite.Stop();podeFechar=true;BeginInvoke((Action)Close);return;
        case "falhou":limite.Stop();if(MessageBox.Show(this,"Não consegui gravar as últimas alterações.\n\n"+p[3]+"\n\nFechar mesmo assim?",Text,MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)==DialogResult.Yes){podeFechar=true;BeginInvoke((Action)Close);}return;
        default:throw new Exception("operação desconhecida");
      }
      web.CoreWebView2.PostWebMessageAsString(id+"\n"+(r==null?"vazio":"ok")+"\n"+r);
    }catch(Exception e){web.CoreWebView2.PostWebMessageAsString(id+"\nerro\n"+e.Message);}
  }
  static string Caminho(string nome){if(!Colecoes.Contains(nome))throw new Exception("nome inválido");return Path.Combine(Principal.Dados,nome+".json");}
  static string Ler(string f,Encoding e){return File.Exists(f)?File.ReadAllText(f,e):null;}
  // com o OneDrive, "Documentos" pode apontar para outro lugar: procura nos dois
  static string LerBeerSmith(string nome){
    foreach(string d in new[]{Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Documents"),Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)}){string r=Ler(Path.Combine(d,"BeerSmith3",nome),Encoding.GetEncoding(28591));if(r!=null)return r;}
    return null;
  }
  // grava num arquivo temporário e troca de uma vez, guardando a versão anterior em .bak
  static void Gravar(string f,string texto){
    string t=f+".tmp";byte[] b=Utf8.GetBytes(texto);
    using(var s=new FileStream(t,FileMode.Create,FileAccess.Write)){s.Write(b,0,b.Length);s.Flush(true);}
    if(File.Exists(f))File.Replace(t,f,f+".bak",true);else File.Move(t,f);
  }
  void Fechando(object s,FormClosingEventArgs e){
    if(podeFechar||!pronta)return;
    e.Cancel=true;if(limite.Enabled)return;limite.Start();web.CoreWebView2.PostWebMessageAsString("0\nfechar\n");
  }
}
