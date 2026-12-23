use super::{command, err, output, ResultS, STANDARD};
use base64::Engine;
use serde_json::Value;
use std::{io::Write, process::Stdio};

fn allowed(path: &str) -> bool {
    matches!(path, "/prompt" | "/v1/audio/speech")
        || (path.starts_with("/history/")
            && path[9..].chars().all(|c| c.is_ascii_hexdigit() || c == '-'))
        || (path.starts_with("/view?filename=")
            && path
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"/?=%&-._".contains(&b)))
}
#[tauri::command]
pub async fn speech(port: u16, path: String, payload: Option<Value>) -> ResultS<String> {
    tauri::async_runtime::spawn_blocking(move||{
    if path=="system"{
      if !cfg!(windows){return Err("System speech requires Windows. Select a local adapter.".into())}
      let data=payload.ok_or("Missing speech request")?;
      let text=data["input"].as_str().ok_or("Missing text")?;
      if text.is_empty()||text.len()>5000{return Err("Use 1–5000 bytes of text".into())}
      let script=r#"$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$d=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:VAS_SPEECH)) | ConvertFrom-Json
$s=New-Object System.Speech.Synthesis.SpeechSynthesizer
if($d.voice){$s.SelectVoice($d.voice)}
elseif($d.language){$v=$s.GetInstalledVoices() | Where-Object {$_.Enabled -and ($_.VoiceInfo.Culture.Name -eq $d.language -or $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq $d.language -or $_.VoiceInfo.Culture.EnglishName.Split(' ')[0] -eq $d.language)} | Select-Object -First 1
if(!$v){throw 'No installed voice for this language'};$s.SelectVoice($v.VoiceInfo.Name)}
$s.Rate=[Math]::Max(-10,[Math]::Min(10,[int](($d.speed-1)*10)))
$m=New-Object IO.MemoryStream
$s.SetOutputToWaveStream($m)
Add-Type -ReferencedAssemblies System.Speech -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Speech.Synthesis;
public class Timing {
 public List<object> words=new List<object>();
 public List<object> phones=new List<object>();
 public Timing(SpeechSynthesizer s) {
   s.SpeakProgress+=(o,e)=>words.Add(new {text=e.Text,ms=e.AudioPosition.TotalMilliseconds});
   s.PhonemeReached+=(o,e)=>phones.Add(new {text=e.Phoneme,ms=e.AudioPosition.TotalMilliseconds});
 }
}
'@
$timing=[Timing]::new($s)
$s.Speak([string]$d.input)
$s.SetOutputToNull()
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
[Console]::Write((@{audio=[Convert]::ToBase64String($m.ToArray());words=$timing.words;phones=$timing.phones}|ConvertTo-Json -Depth 5 -Compress))
$s.Dispose()"#;
      return output(command("powershell.exe").args(["-NoProfile","-NonInteractive","-Command",script]).env("VAS_SPEECH",STANDARD.encode(data.to_string())).output().map_err(err)?)
    }
    if port==0||!allowed(&path)||payload.is_some()!=matches!(path.as_str(),"/prompt"|"/v1/audio/speech"){return Err("Invalid local speech route".into())}
    if path=="/prompt"{
      let graph=&payload.as_ref().unwrap()["prompt"];
      if graph.as_object().map(|o|o.len())!=Some(2)||graph["1"]["class_type"]!="OpenCodeDrama3Vulkan"||graph["2"]["class_type"]!="PreviewAudio"{return Err("Expected Drama 3 preview graph".into())}
    }
    let mut cmd=command(if cfg!(windows){"curl.exe"}else{"curl"});
    cmd.args(["-q","--noproxy","*","--globoff","--fail","--silent","--show-error","--max-time","180","--max-filesize","33554432"]).arg(format!("http://127.0.0.1:{port}{path}"));
    if payload.is_some(){cmd.args(["-H","Content-Type: application/json","--data-binary","@-"]).stdin(Stdio::piped());}
    let mut child=cmd.stdout(Stdio::piped()).stderr(Stdio::piped()).spawn().map_err(err)?;
    if let Some(data)=payload{child.stdin.take().unwrap().write_all(data.to_string().as_bytes()).map_err(err)?;}
    let result=child.wait_with_output().map_err(err)?;
    if !result.status.success(){return output(result)}
    if path.starts_with("/view?")||path=="/v1/audio/speech"{Ok(STANDARD.encode(result.stdout))}else{output(result)}
 }).await.map_err(err)?
}
#[test]
fn speech_routes_are_scoped() {
    assert!(allowed("/history/abcd-1234"));
    assert!(!allowed("/history/../other"));
    assert!(!allowed("/interrupt"));
    assert!(!allowed("https://example.org"));
}
