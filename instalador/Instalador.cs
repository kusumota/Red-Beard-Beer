// Instalador e desinstalador do Red Beard Beer (só para o usuário atual, sem administrador).
// Compilado duas vezes: com o pacote embutido (instalador) e com DESINSTALAR definido.
// Opções: /silencioso   /trazer:<pasta dados>   /apagardados   /teste:<pasta> (nada fora dessa pasta, exceto a chave de teste)
using System;using System.Collections.Generic;using System.Diagnostics;using System.Drawing;using System.IO;using System.IO.Compression;using System.Reflection;using System.Threading;using System.Windows.Forms;using Microsoft.Win32;
[assembly:AssemblyTitle("Instalador do Red Beard Beer")][assembly:AssemblyProduct("Red Beard Beer")][assembly:AssemblyVersion("1.1.0.0")]
static class Local{
  public const string Nome="Red Beard Beer",Versao="1.1.0";
  public static string Teste;
  static string Pasta(Environment.SpecialFolder f){return Environment.GetFolderPath(f);}
  public static string Dir{get{return Teste!=null?Path.Combine(Teste,"programa"):Path.Combine(Pasta(Environment.SpecialFolder.LocalApplicationData),"Programs",Nome);}}
  public static string App{get{return Path.Combine(Dir,"app");}}
  public static string Exe{get{return Path.Combine(Dir,Nome+".exe");}}
  public static string Des{get{return Path.Combine(Dir,"Desinstalar.exe");}}
  public static string RaizDados{get{return Teste!=null?Path.Combine(Teste,"dados-usuario"):Path.Combine(Pasta(Environment.SpecialFolder.ApplicationData),Nome);}}
  public static string Dados{get{return Path.Combine(RaizDados,"dados");}}
  public static string Desktop{get{return Path.Combine(Teste!=null?Teste:Pasta(Environment.SpecialFolder.DesktopDirectory),Nome+".lnk");}}
  public static string Menu{get{return Path.Combine(Teste!=null?Path.Combine(Teste,"menu"):Pasta(Environment.SpecialFolder.Programs),Nome+".lnk");}}
  public static string Chave{get{return @"Software\Microsoft\Windows\CurrentVersion\Uninstall\RedBeardBeer"+(Teste!=null?"-teste":"");}}
  public static bool TemReceitas(string d){return !string.IsNullOrEmpty(d)&&(File.Exists(Path.Combine(d,"recipes.json"))||File.Exists(Path.Combine(d,"recipes.json.bak")));}
  // Fecha apenas os processos que rodam de dentro da pasta instalada ("node" é da versão 1.0). Pede para fechar antes, para o programa gravar
  public static void Fechar(){
    foreach(string n in new[]{"node",Nome})foreach(var p in Process.GetProcessesByName(n))using(p)
      try{if(p.MainModule.FileName.StartsWith(Dir+"\\",StringComparison.OrdinalIgnoreCase)){if(!(p.CloseMainWindow()&&p.WaitForExit(6000)))p.Kill();p.WaitForExit(5000);}}catch(Exception){}
  }
  public static void ApagarPasta(string d){for(int i=0;;i++)try{if(Directory.Exists(d))Directory.Delete(d,true);return;}catch(Exception){if(i>9)throw;Thread.Sleep(300);}}
}
static class Trabalho{
#if !DESINSTALAR
  static void Atalho(string lnk){
    Directory.CreateDirectory(Path.GetDirectoryName(lnk));
    dynamic sh=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
    dynamic a=sh.CreateShortcut(lnk);a.TargetPath=Local.Exe;a.WorkingDirectory=Local.Dir;a.IconLocation=Local.Exe+",0";a.Description="Receitas e cálculos de brassagem";a.Save();
  }
  public static void Instalar(string trazer,bool desktop,Action<int,string> passo){
    passo(2,"Preparando…");Local.Fechar();Directory.CreateDirectory(Local.Dir);
    string novo=Local.App+".novo",velho=Local.App+".velho";Local.ApagarPasta(novo);
    using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("pacote.zip"))using(var z=new ZipArchive(s,ZipArchiveMode.Read)){
      long total=0,feito=0;foreach(var e in z.Entries)total+=e.Length;
      string raiz=Path.GetFullPath(novo)+"\\";
      foreach(var e in z.Entries){
        string d=Path.GetFullPath(Path.Combine(novo,e.FullName));if(!d.StartsWith(raiz,StringComparison.OrdinalIgnoreCase))throw new IOException("Pacote inválido");
        if(e.FullName.EndsWith("/"))continue;
        Directory.CreateDirectory(Path.GetDirectoryName(d));
        using(var a=e.Open())using(var b=File.Create(d)){var buf=new byte[1<<18];int n;while((n=a.Read(buf,0,buf.Length))>0){b.Write(buf,0,n);feito+=n;passo(5+(int)(75*feito/Math.Max(1,total)),"Copiando arquivos…");}}
      }
    }
    // só troca a versão antiga depois que a nova foi copiada por inteiro
    Local.ApagarPasta(velho);if(Directory.Exists(Local.App))Directory.Move(Local.App,velho);
    try{Directory.Move(novo,Local.App);}catch(Exception){if(Directory.Exists(velho))Directory.Move(velho,Local.App);throw;}
    Local.ApagarPasta(velho);
    foreach(string f in new[]{Local.Nome+".exe","Desinstalar.exe"}){string o=Path.Combine(Local.App,f),d=Path.Combine(Local.Dir,f);File.Delete(d);File.Move(o,d);}
    if(trazer!=null&&Local.TemReceitas(trazer)&&!Local.TemReceitas(Local.Dados)){
      passo(85,"Trazendo suas receitas…");Directory.CreateDirectory(Local.Dados);
      foreach(string f in Directory.GetFiles(trazer))if(f.EndsWith(".json")||f.EndsWith(".json.bak"))File.Copy(f,Path.Combine(Local.Dados,Path.GetFileName(f)),true);
    }
    passo(92,"Criando atalhos…");Atalho(Local.Menu);if(desktop)Atalho(Local.Desktop);
    long kb=0;foreach(string f in Directory.GetFiles(Local.Dir,"*",SearchOption.AllDirectories))kb+=new FileInfo(f).Length/1024;
    using(var k=Registry.CurrentUser.CreateSubKey(Local.Chave)){
      k.SetValue("DisplayName",Local.Nome);k.SetValue("DisplayVersion",Local.Versao);k.SetValue("Publisher",Local.Nome);k.SetValue("DisplayIcon",Local.Exe);k.SetValue("InstallLocation",Local.Dir);
      string t=Local.Teste!=null?" \"/teste:"+Local.Teste+"\"":"";k.SetValue("UninstallString","\""+Local.Des+"\""+t);k.SetValue("QuietUninstallString","\""+Local.Des+"\" /silencioso"+t);
      k.SetValue("EstimatedSize",(int)kb,RegistryValueKind.DWord);k.SetValue("NoModify",1,RegistryValueKind.DWord);k.SetValue("NoRepair",1,RegistryValueKind.DWord);
    }
    passo(100,"Pronto");
  }
#else
  public static void Desinstalar(bool apagarDados){
    Local.Fechar();File.Delete(Local.Desktop);File.Delete(Local.Menu);
    Local.ApagarPasta(Local.App);File.Delete(Local.Exe);
    if(apagarDados){Local.ApagarPasta(Local.Dados);try{Directory.Delete(Local.RaizDados);}catch(IOException){}}
    if(Local.Teste==null)try{string n=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),Local.Nome);Local.ApagarPasta(Path.Combine(n,"navegador"));if(Directory.Exists(n))Directory.Delete(n);}catch(IOException){}catch(UnauthorizedAccessException){}
    Registry.CurrentUser.DeleteSubKeyTree(Local.Chave,false);
    // este arquivo está em uso: é apagado logo depois de fechar; a pasta só sai se estiver vazia
    if(string.Equals(Assembly.GetExecutingAssembly().Location,Local.Des,StringComparison.OrdinalIgnoreCase))
      Process.Start(new ProcessStartInfo("cmd.exe","/d /c ping -n 3 127.0.0.1 >nul & del /f /q \""+Local.Des+"\" & rmdir \""+Local.Dir+"\""){CreateNoWindow=true,UseShellExecute=false,WorkingDirectory=Path.GetTempPath()});
  }
#endif
}
#if !DESINSTALAR
class Janela:Form{
  static readonly Color Preto=Color.FromArgb(13,13,15),Cobre=Color.FromArgb(148,80,31),Creme=Color.FromArgb(245,239,228),Tinta=Color.FromArgb(27,22,19),Suave=Color.FromArgb(107,90,76);
  readonly CheckBox desk=new CheckBox(),traz=new CheckBox();readonly Label origem=new Label(),estado=new Label();readonly Button ok=new Button(),sair=new Button(),proc=new Button();readonly ProgressBar barra=new ProgressBar();
  string pasta;bool pronto,ocupado;
  Label L(string t,int x,int y,int w,int h,Color c,float tam,FontStyle e){var l=new Label{Text=t,Left=x,Top=y,Width=w,Height=h,ForeColor=c,Font=new Font("Segoe UI",tam,e),BackColor=Color.Transparent,UseMnemonic=false};Controls.Add(l);return l;}
  static void Bt(Button b,string t,int x,int w,bool pri){b.Text=t;b.SetBounds(x,376,w,36);b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderColor=Cobre;b.BackColor=pri?Cobre:Creme;b.ForeColor=pri?Color.White:Tinta;}
  public Janela(string trazer){
    SuspendLayout();AutoScaleMode=AutoScaleMode.Dpi;AutoScaleDimensions=new SizeF(96,96);
    Text="Instalar "+Local.Nome;ClientSize=new Size(600,428);FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;BackColor=Creme;Font=new Font("Segoe UI",10);
    Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    var lado=new Panel{Left=0,Top=0,Width=170,Height=428,BackColor=Preto};
    lado.Controls.Add(new PictureBox{Left=20,Top=60,Width=130,Height=130,SizeMode=PictureBoxSizeMode.Zoom,Image=Image.FromStream(Assembly.GetExecutingAssembly().GetManifestResourceStream("icone.png"))});
    lado.Controls.Add(new Label{Text=Local.Nome,Left=0,Top=200,Width=170,Height=40,BackColor=Cobre,ForeColor=Color.White,TextAlign=ContentAlignment.MiddleCenter,Font=new Font("Segoe Script",11,FontStyle.Bold)});Controls.Add(lado);
    bool atualiza=File.Exists(Local.Exe),tem=Local.TemReceitas(Local.Dados);
    L(atualiza?"Atualizar o "+Local.Nome:"Instalar o "+Local.Nome,194,24,390,36,Tinta,15,FontStyle.Bold);
    L("Receitas e cálculos de brassagem. A instalação é só para o seu usuário e não pede senha de administrador.",194,64,386,48,Suave,9.5f,FontStyle.Regular);
    L("Pasta do programa",194,120,386,20,Tinta,9.5f,FontStyle.Bold);L(Local.Dir,194,141,386,38,Suave,9,FontStyle.Regular);
    desk.Text="Criar atalho na área de trabalho";desk.Checked=true;desk.SetBounds(194,186,386,26);Controls.Add(desk);
    traz.SetBounds(194,218,290,26);proc.SetBounds(484,214,96,32);proc.Text="Procurar…";proc.FlatStyle=FlatStyle.Flat;proc.FlatAppearance.BorderColor=Cobre;
    origem.SetBounds(212,248,368,42);origem.ForeColor=Suave;origem.Font=new Font("Segoe UI",9);origem.UseMnemonic=false;origem.AutoEllipsis=true;
    if(tem){origem.SetBounds(194,218,386,42);origem.Text="Suas receitas já instaladas serão mantidas.";Controls.Add(origem);}
    else{traz.Text="Trazer receitas que já tenho";Controls.Add(traz);Controls.Add(proc);Controls.Add(origem);Escolhe(trazer);
      proc.Click+=delegate{using(var d=new FolderBrowserDialog{Description="Escolha a pasta \"dados\" do Red Beard Beer",ShowNewFolderButton=false})if(d.ShowDialog(this)==DialogResult.OK){string p=d.SelectedPath;if(!Local.TemReceitas(p))p=Path.Combine(p,"dados");if(Local.TemReceitas(p))Escolhe(p);else MessageBox.Show(this,"Essa pasta não tem receitas do Red Beard Beer.",Text);}};}
    barra.SetBounds(194,304,386,14);barra.Visible=false;Controls.Add(barra);estado.SetBounds(194,320,386,34);estado.ForeColor=Suave;Controls.Add(estado);
    Bt(ok,atualiza?"Atualizar":"Instalar",460,120,true);Bt(sair,"Cancelar",344,106,false);Controls.Add(ok);Controls.Add(sair);AcceptButton=ok;CancelButton=sair;
    ok.Click+=delegate{if(pronto){Process.Start(new ProcessStartInfo(Local.Exe){WorkingDirectory=Local.Dir});Close();}else Comeca();};sair.Click+=delegate{Close();};
    FormClosing+=(s,e)=>{if(ocupado)e.Cancel=true;};ResumeLayout(false);PerformLayout();
  }
  void Escolhe(string p){pasta=p;traz.Enabled=traz.Checked=p!=null;origem.Text=p!=null?"De: "+p:"Se você já usa o programa, escolha a pasta \"dados\" dele.";}
  void Comeca(){
    ocupado=true;ok.Enabled=sair.Enabled=desk.Enabled=traz.Enabled=proc.Enabled=false;barra.Visible=true;string de=traz.Checked?pasta:null;bool d=desk.Checked;
    var t=new Thread(()=>{Exception erro=null;int ult=-1;try{Trabalho.Instalar(de,d,(n,m)=>{if(n!=ult){ult=n;BeginInvoke((Action)(()=>{barra.Value=n;estado.Text=m;}));}});}catch(Exception e){erro=e;}
      BeginInvoke((Action)(()=>{ocupado=false;sair.Enabled=ok.Enabled=true;if(erro!=null){barra.Visible=false;estado.ForeColor=Color.Firebrick;estado.Text="Não deu certo: "+erro.Message;ok.Text="Tentar de novo";desk.Enabled=proc.Enabled=true;traz.Enabled=pasta!=null;return;}
        pronto=true;estado.ForeColor=Suave;estado.Text="Instalado. O programa também está no menu Iniciar.";ok.Text="Abrir agora";sair.Text="Fechar";}));});
    t.SetApartmentState(ApartmentState.STA);t.Start();
  }
}
#endif
static class Principal{
  // Procura a pasta de receitas perto do instalador (ele costuma ficar dentro da pasta do projeto)
  static string Achar(){string d=AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');for(int i=0;i<3&&d!=null;i++,d=Path.GetDirectoryName(d)){string p=Path.Combine(d,"dados");if(Local.TemReceitas(p))return p;}return null;}
  #pragma warning disable 219
  [STAThread]static int Main(string[] args){
    bool quieto=false,apagar=false;string trazer=null;
    foreach(string a in args){if(a=="/silencioso")quieto=true;else if(a=="/apagardados")apagar=true;else if(a.StartsWith("/trazer:"))trazer=a.Substring(8);else if(a.StartsWith("/teste:"))Local.Teste=Path.GetFullPath(a.Substring(7));}
    Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
    try{
#if DESINSTALAR
      if(!quieto){
        if(MessageBox.Show("Remover o Red Beard Beer deste computador?","Desinstalar",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return 2;
        if(Local.TemReceitas(Local.Dados))apagar=MessageBox.Show("Apagar também as suas receitas?\n\nEscolha Não para guardá-las. Se você instalar de novo, elas voltam a aparecer.\n\nPasta: "+Local.Dados,"Desinstalar",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)==DialogResult.Yes;
      }
      Trabalho.Desinstalar(apagar);if(!quieto)MessageBox.Show("O Red Beard Beer foi removido."+(apagar?"":" Suas receitas foram mantidas."),"Desinstalar");
#else
      if(quieto)Trabalho.Instalar(trazer,true,(n,m)=>{});else Application.Run(new Janela(trazer??Achar()));
#endif
      return 0;
    }catch(Exception e){if(quieto)Console.Error.WriteLine(e);else MessageBox.Show("Não deu certo: "+e.Message,Local.Nome,MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
  }
}
