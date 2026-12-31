// Instalador e desinstalador do Red Beard Beer.
// Padrão: Arquivos de Programas (o Windows pede autorização); o usuário pode escolher outra pasta.
// A janela roda sempre como o usuário comum e cuida das receitas e do atalho da área de trabalho; só a cópia
// do programa roda como administrador, num segundo processo, e apenas quando a pasta exige.
// Compilado duas vezes: com o pacote embutido (instalador) e com DESINSTALAR definido.
// Opções: /silencioso  /pasta:<destino>  /trazer:<pasta dados>  /apagardados
// Testes: /teste:<pasta> (atalhos, dados e registro separados)  /simularadmin (segundo processo sem pedir autorização)
using System;using System.Collections.Generic;using System.Diagnostics;using System.Drawing;using System.IO;using System.IO.Compression;using System.Reflection;using System.Security.Principal;using System.Threading;using System.Windows.Forms;using Microsoft.Win32;
[assembly:AssemblyTitle("Instalador do Red Beard Beer")][assembly:AssemblyProduct("Red Beard Beer")][assembly:AssemblyVersion("1.11.0.0")]
static class Local{
  public const string Nome="Red Beard Beer",Versao="1.11.0";
  public static string Teste,Dir;public static bool Simular;
  static string Pasta(Environment.SpecialFolder f){return Environment.GetFolderPath(f);}
  public static string Padrao{get{return Path.Combine(Pasta(Environment.SpecialFolder.ProgramFiles),Nome);}}
  public static string App{get{return Path.Combine(Dir,"app");}}
  public static string Exe{get{return Path.Combine(Dir,Nome+".exe");}}
  public static string Des{get{return Path.Combine(Dir,"Desinstalar.exe");}}
  public static string RaizDados{get{return Teste!=null?Path.Combine(Teste,"dados-usuario"):Path.Combine(Pasta(Environment.SpecialFolder.ApplicationData),Nome);}}
  public static string Dados{get{return Path.Combine(RaizDados,"dados");}}
  public static string Desktop{get{return Path.Combine(Teste!=null?Teste:Pasta(Environment.SpecialFolder.DesktopDirectory),Nome+".lnk");}}
  public static string Menu(bool maquina){return Path.Combine(Teste!=null?Path.Combine(Teste,maquina?"menu-todos":"menu"):Pasta(maquina?Environment.SpecialFolder.CommonPrograms:Environment.SpecialFolder.Programs),Nome+".lnk");}
  public const string Lista=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\";
  public static string Chave(bool maquina){return Lista+"RedBeardBeer"+(Teste!=null?(maquina?"-teste-todos":"-teste"):"");}
  public static RegistryKey Raiz(bool maquina){return maquina&&Teste==null?Registry.LocalMachine:Registry.CurrentUser;}
  public static bool TemReceitas(string d){return !string.IsNullOrEmpty(d)&&(File.Exists(Path.Combine(d,"recipes.json"))||File.Exists(Path.Combine(d,"recipes.json.bak")));}
  public static bool EhInstalacao(string d){return File.Exists(Path.Combine(d,"Desinstalar.exe"))&&File.Exists(Path.Combine(d,Nome+".exe"))&&Directory.Exists(Path.Combine(d,"app"));}
  public static bool Registrada(bool maquina,out string dir){dir=null;using(var k=Raiz(maquina).OpenSubKey(Chave(maquina)))if(k!=null)dir=k.GetValue("InstallLocation") as string;return dir!=null&&EhInstalacao(dir);}
  public static string Existente(){string d;return Registrada(true,out d)||Registrada(false,out d)?d:null;}
  // Confere a pasta escolhida. Nunca instala no meio de arquivos de outra pessoa: numa pasta ocupada, cria uma subpasta
  public static string Ajustar(string p){
    p=(p??"").Trim().Trim('"');
    if(p.Length<3||p[1]!=':'||p[2]!='\\'||p.IndexOf('%')>=0)throw new Exception("Escolha uma pasta completa, como C:\\Programas\\"+Nome+".");
    try{p=Path.GetFullPath(p);}catch(Exception){throw new Exception("O nome da pasta tem caracteres inválidos.");}
    if(!Directory.Exists(Path.GetPathRoot(p)))throw new Exception("O disco "+Path.GetPathRoot(p)+" não existe.");
    string win=Pasta(Environment.SpecialFolder.Windows);if((p+"\\").StartsWith(win+"\\",StringComparison.OrdinalIgnoreCase))throw new Exception("Escolha uma pasta fora da pasta do Windows.");
    if(Ocupada(p))p=Path.Combine(p,Nome);else p=p.TrimEnd('\\');
    if(p.Length>150)throw new Exception("O caminho da pasta é longo demais.");
    if(Ocupada(p))throw new Exception("A pasta "+p+" já tem outros arquivos. Escolha outra.");
    return p;
  }
  static bool Ocupada(string p){
    if(p.Length<=3)return true;if(File.Exists(p))throw new Exception("Já existe um arquivo com esse nome.");if(!Directory.Exists(p)||EhInstalacao(p))return false;
    try{foreach(string x in Directory.EnumerateFileSystemEntries(p))return true;}catch(UnauthorizedAccessException){return true;}return false;
  }
  public static bool Admin(){using(var i=WindowsIdentity.GetCurrent())return new WindowsPrincipal(i).IsInRole(WindowsBuiltInRole.Administrator);}
  // Tenta criar uma pasta vazia no destino (ou no primeiro pai que existe) para saber se o usuário pode gravar ali
  public static bool PrecisaAdmin(string dir){
    if(Simular)return true;string d=dir;while(!Directory.Exists(d))d=Path.GetDirectoryName(d);
    string t=Path.Combine(d,"rbb-"+Guid.NewGuid().ToString("N"));try{Directory.CreateDirectory(t);Directory.Delete(t);return false;}catch(UnauthorizedAccessException){return true;}
  }
  // Repete o programa como administrador só para a parte que mexe na pasta do programa
  public static void ComoAdmin(string tarefa){
    var p=new ProcessStartInfo(Assembly.GetExecutingAssembly().Location,tarefa+" \"/pasta:"+Dir+"\""+(Teste!=null?" \"/teste:"+Teste+"\"":"")){UseShellExecute=true};if(!Simular)p.Verb="runas";
    try{using(var x=Process.Start(p)){x.WaitForExit();if(x.ExitCode!=0)throw new Exception("a etapa de administrador não terminou.");}}
    catch(System.ComponentModel.Win32Exception e){if(e.NativeErrorCode==1223)throw new Exception("a autorização do Windows foi recusada. Autorize ou escolha outra pasta.");throw;}
  }
  // Fecha apenas os processos que rodam de dentro da pasta instalada. Pede para fechar antes, para o programa gravar
  public static void Fechar(){
    foreach(var p in Process.GetProcessesByName(Nome))using(p)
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
    bool eleva=Local.PrecisaAdmin(Local.Dir)&&!Local.Admin();string d;
    // uma instalação feita para todos continua sendo para todos
    if(!eleva&&!Local.Admin()&&Local.Registrada(true,out d)&&string.Equals(d,Local.Dir,StringComparison.OrdinalIgnoreCase))eleva=true;
    if(eleva){passo(-1,"Aguardando a autorização do Windows e copiando…");Local.ComoAdmin("/copiar");}else Copiar(Local.Admin(),passo);
    // daqui em diante é tudo do usuário que abriu o instalador
    if(trazer!=null&&Local.TemReceitas(trazer)&&!Local.TemReceitas(Local.Dados)){
      passo(94,"Trazendo suas receitas…");Directory.CreateDirectory(Local.Dados);
      foreach(string f in Directory.GetFiles(trazer))if(f.EndsWith(".json")||f.EndsWith(".json.bak"))File.Copy(f,Path.Combine(Local.Dados,Path.GetFileName(f)),true);
    }
    if(desktop)Atalho(Local.Desktop);passo(100,"Pronto");
  }
  public static void Copiar(bool maquina,Action<int,string> passo){
    try{CopiarTudo(maquina,passo);}
    // cópia que falha no meio não deixa restos (nem uma instalação antiga é afetada)
    catch(Exception){try{Local.ApagarPasta(Local.App+".novo");if(!Local.EhInstalacao(Local.Dir)&&Directory.Exists(Local.Dir))Directory.Delete(Local.Dir);}catch(Exception){}throw;}
  }
  static void CopiarTudo(bool maquina,Action<int,string> passo){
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
    passo(92,"Criando atalhos…");Atalho(Local.Menu(maquina));
    long kb=0;foreach(string f in Directory.GetFiles(Local.Dir,"*",SearchOption.AllDirectories))kb+=new FileInfo(f).Length/1024;
    using(var k=Local.Raiz(maquina).CreateSubKey(Local.Chave(maquina))){
      k.SetValue("DisplayName",Local.Nome);k.SetValue("DisplayVersion",Local.Versao);k.SetValue("Publisher",Local.Nome);k.SetValue("DisplayIcon",Local.Exe);k.SetValue("InstallLocation",Local.Dir);
      string t=Local.Teste!=null?" \"/teste:"+Local.Teste+"\"":"";k.SetValue("UninstallString","\""+Local.Des+"\""+t);k.SetValue("QuietUninstallString","\""+Local.Des+"\" /silencioso"+t);
      k.SetValue("EstimatedSize",(int)kb,RegistryValueKind.DWord);k.SetValue("NoModify",1,RegistryValueKind.DWord);k.SetValue("NoRepair",1,RegistryValueKind.DWord);
    }
  }
#else
  public static void Desinstalar(bool apagarDados){
    string d;bool maquina=Local.Registrada(true,out d)&&string.Equals(d,Local.Dir,StringComparison.OrdinalIgnoreCase);
    if((maquina||Local.PrecisaAdmin(Local.Dir))&&!Local.Admin())Local.ComoAdmin("/remover");else Remover(maquina);
    // daqui em diante é tudo do usuário que abriu o desinstalador
    File.Delete(Local.Desktop);
    if(apagarDados){Local.ApagarPasta(Local.Dados);try{Directory.Delete(Local.RaizDados);}catch(IOException){}}
    if(Local.Teste==null)try{string n=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),Local.Nome);Local.ApagarPasta(Path.Combine(n,"navegador"));if(Directory.Exists(n))Directory.Delete(n);}catch(IOException){}catch(UnauthorizedAccessException){}
  }
  // Apaga só o que o instalador criou; a pasta em si só sai se ficar vazia
  public static void Remover(bool maquina){
    if(!Local.EhInstalacao(Local.Dir))throw new Exception("Esta pasta não é uma instalação do Red Beard Beer.");
    Local.Fechar();Local.ApagarPasta(Local.App);File.Delete(Local.Exe);File.Delete(Local.Menu(maquina));
    Local.Raiz(maquina).DeleteSubKeyTree(Local.Chave(maquina),false);
    // este arquivo está em uso: tenta de novo, por até 10 minutos, até as mensagens serem fechadas
    string u="\""+Local.Des+"\"",sis=Environment.SystemDirectory;
    Process.Start(new ProcessStartInfo(Path.Combine(sis,"cmd.exe"),"/d /c (for /l %i in (1,1,600) do @if exist "+u+" (del /f /q "+u+" 2>nul & if exist "+u+" "+Path.Combine(sis,"ping.exe")+" -n 2 127.0.0.1 >nul)) & rmdir \""+Local.Dir+"\""){CreateNoWindow=true,UseShellExecute=false,WorkingDirectory=sis});
  }
#endif
}
#if !DESINSTALAR
class Janela:Form{
  static readonly Color Preto=Color.FromArgb(13,13,15),Cobre=Color.FromArgb(148,80,31),Creme=Color.FromArgb(245,239,228),Tinta=Color.FromArgb(27,22,19),Suave=Color.FromArgb(107,90,76);
  readonly CheckBox desk=new CheckBox(),traz=new CheckBox();readonly Label origem=new Label(),estado=new Label();readonly Button ok=new Button(),sair=new Button(),proc=new Button(),mudar=new Button();readonly TextBox destino=new TextBox();readonly ProgressBar barra=new ProgressBar();
  string pasta;bool pronto,ocupado;
  Label L(string t,int x,int y,int w,int h,Color c,float tam,FontStyle e){var l=new Label{Text=t,Left=x,Top=y,Width=w,Height=h,ForeColor=c,Font=new Font("Segoe UI",tam,e),BackColor=Color.Transparent,UseMnemonic=false};Controls.Add(l);return l;}
  static void Bt(Button b,string t,int x,int w,bool pri){b.Text=t;b.SetBounds(x,376,w,36);b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderColor=Cobre;b.BackColor=pri?Cobre:Creme;b.ForeColor=pri?Color.White:Tinta;}
  static void Bt2(Button b,string t,int x,int y){b.Text=t;b.SetBounds(x,y,96,32);b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderColor=Cobre;}
  public Janela(string trazer){
    SuspendLayout();AutoScaleMode=AutoScaleMode.Dpi;AutoScaleDimensions=new SizeF(96,96);
    Text="Instalar "+Local.Nome;ClientSize=new Size(600,428);FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;BackColor=Creme;Font=new Font("Segoe UI",10);
    Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    var lado=new Panel{Left=0,Top=0,Width=170,Height=428,BackColor=Preto};
    lado.Controls.Add(new PictureBox{Left=20,Top=60,Width=130,Height=130,SizeMode=PictureBoxSizeMode.Zoom,Image=Image.FromStream(Assembly.GetExecutingAssembly().GetManifestResourceStream("icone.png"))});
    lado.Controls.Add(new Label{Text=Local.Nome,Left=0,Top=200,Width=170,Height=40,BackColor=Cobre,ForeColor=Color.White,TextAlign=ContentAlignment.MiddleCenter,Font=new Font("Segoe Script",11,FontStyle.Bold)});Controls.Add(lado);
    string ja=Local.Existente();if(ja!=null)Local.Dir=ja;bool atualiza=ja!=null||Local.EhInstalacao(Local.Dir),tem=Local.TemReceitas(Local.Dados);
    L(atualiza?"Atualizar o "+Local.Nome:"Instalar o "+Local.Nome,194,24,390,36,Tinta,15,FontStyle.Bold);
    L("Receitas e cálculos de brassagem.",194,62,386,22,Suave,9.5f,FontStyle.Regular);
    L("Instalar em",194,98,386,20,Tinta,9.5f,FontStyle.Bold);
    destino.Text=Local.Dir;destino.SetBounds(194,122,282,26);Controls.Add(destino);Bt2(mudar,"Procurar…",484,120);Controls.Add(mudar);
    L(atualiza?"Para mudar de pasta, desinstale antes. As receitas são mantidas.":"Em Arquivos de Programas, o Windows pede sua autorização.",194,153,386,22,Suave,9,FontStyle.Regular);
    if(atualiza){destino.ReadOnly=true;mudar.Enabled=false;}
    mudar.Click+=delegate{using(var d=new FolderBrowserDialog{Description="Escolha onde instalar o Red Beard Beer",ShowNewFolderButton=true})if(d.ShowDialog(this)==DialogResult.OK)try{destino.Text=Local.Ajustar(d.SelectedPath);}catch(Exception e){MessageBox.Show(this,e.Message,Text);}};
    desk.Text="Criar atalho na área de trabalho";desk.Checked=true;desk.SetBounds(194,186,386,26);Controls.Add(desk);
    traz.SetBounds(194,218,290,26);Bt2(proc,"Procurar…",484,214);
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
    try{Local.Dir=Local.Ajustar(destino.Text);destino.Text=Local.Dir;}catch(Exception e){MessageBox.Show(this,e.Message,Text,MessageBoxButtons.OK,MessageBoxIcon.Information);destino.Focus();return;}
    bool livre=!destino.ReadOnly;estado.Text="";
    ocupado=true;ok.Enabled=sair.Enabled=desk.Enabled=traz.Enabled=proc.Enabled=mudar.Enabled=destino.Enabled=false;barra.Visible=true;string de=traz.Checked?pasta:null;bool d=desk.Checked;
    var t=new Thread(()=>{Exception erro=null;int ult=-2;try{Trabalho.Instalar(de,d,(n,m)=>{if(n!=ult){ult=n;BeginInvoke((Action)(()=>{barra.Style=n<0?ProgressBarStyle.Marquee:ProgressBarStyle.Blocks;if(n>=0)barra.Value=n;estado.ForeColor=Suave;estado.Text=m;}));}});}catch(Exception e){erro=e;}
      BeginInvoke((Action)(()=>{ocupado=false;sair.Enabled=ok.Enabled=true;if(erro!=null){barra.Visible=false;estado.ForeColor=Color.Firebrick;estado.Text="Não deu certo: "+erro.Message;ok.Text="Tentar de Novo";desk.Enabled=proc.Enabled=destino.Enabled=true;mudar.Enabled=livre;traz.Enabled=pasta!=null;return;}
        pronto=true;estado.ForeColor=Suave;estado.Text="Instalado. O programa também está no menu Iniciar.";ok.Text="Abrir Agora";sair.Text="Fechar";}));});
    t.SetApartmentState(ApartmentState.STA);t.Start();
  }
}
#endif
static class Principal{
  // Procura a pasta de receitas perto do instalador (ele costuma ficar dentro da pasta do projeto)
  static string Achar(){string d=AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');for(int i=0;i<3&&d!=null;i++,d=Path.GetDirectoryName(d)){string p=Path.Combine(d,"dados");if(Local.TemReceitas(p))return p;}return null;}
  #pragma warning disable 219
  [STAThread]static int Main(string[] args){
    bool quieto=false,apagar=false,interno=false;string trazer=null,pasta=null;
    foreach(string a in args){if(a=="/silencioso")quieto=true;else if(a=="/apagardados")apagar=true;else if(a.StartsWith("/trazer:"))trazer=a.Substring(8);else if(a.StartsWith("/pasta:"))pasta=a.Substring(7);else if(a=="/simularadmin")Local.Simular=true;else if(a=="/copiar"||a=="/remover")interno=true;else if(a.StartsWith("/teste:"))Local.Teste=Path.GetFullPath(a.Substring(7));}
    Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
    try{
#if DESINSTALAR
      Local.Dir=AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
      if(interno){Trabalho.Remover(true);return 0;}
      if(!quieto){
        if(MessageBox.Show("Remover o Red Beard Beer deste computador?","Desinstalar",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return 2;
        if(Local.TemReceitas(Local.Dados))apagar=MessageBox.Show("Apagar também as suas receitas?\n\nEscolha Não para guardá-las. Se você instalar de novo, elas voltam a aparecer.\n\nPasta: "+Local.Dados,"Desinstalar",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)==DialogResult.Yes;
      }
      Trabalho.Desinstalar(apagar);if(!quieto)MessageBox.Show("O Red Beard Beer foi removido."+(apagar?"":" Suas receitas foram mantidas."),"Desinstalar");
#else
      Local.Dir=pasta!=null?Local.Ajustar(pasta):Local.Existente()??Local.Padrao;
      if(interno){Trabalho.Copiar(true,(n,m)=>{});return 0;}
      if(quieto)Trabalho.Instalar(trazer,true,(n,m)=>{});else Application.Run(new Janela(trazer??Achar()));
#endif
      return 0;
    }catch(Exception e){if(quieto)Console.Error.WriteLine(e);else MessageBox.Show("Não deu certo: "+e.Message,Local.Nome,MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
  }
}
