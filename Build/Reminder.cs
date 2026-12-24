using System;
using System.Drawing;
using System.Windows.Forms;
using System.IO;
class EarthReminder {
 [STAThread] static void Main(string[] args){
  if(args.Length!=3)return;
  Application.EnableVisualStyles();
  using(var f=new Form()){
    f.Text="地球online · 提醒";
    f.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    f.StartPosition=FormStartPosition.CenterScreen;
    f.BackColor=Color.White;
    f.AutoScaleMode=AutoScaleMode.Dpi;
    f.TopMost=true;
    f.FormBorderStyle=FormBorderStyle.FixedDialog;
    f.MaximizeBox=false;f.MinimizeBox=false;
    f.ClientSize=new Size(440,215);
    var when=new Label{Text=args[0]+"    "+args[1],Font=new Font("Microsoft YaHei UI",11),ForeColor=Color.Teal,Bounds=new Rectangle(24,20,390,30)};
    var main=new Label{Text=args[2],UseMnemonic=false,AutoEllipsis=true,Font=new Font("Microsoft YaHei UI",14,FontStyle.Bold),ForeColor=Color.FromArgb(23,46,57),Bounds=new Rectangle(24,58,390,85)};
    var ok=new Button{Text="知道了",DialogResult=DialogResult.OK,BackColor=Color.FromArgb(16,131,99),ForeColor=Color.White,FlatStyle=FlatStyle.Flat,Font=when.Font,Bounds=new Rectangle(304,156,110,38)};
    f.Controls.AddRange(new Control[]{when,main,ok});
    f.AcceptButton=ok;f.CancelButton=ok;
    f.Shown+=(s,e)=>{using(var output=Console.OpenStandardOutput()){output.WriteByte(1);output.Flush();}};
    f.ShowDialog();
  }
 }
}
