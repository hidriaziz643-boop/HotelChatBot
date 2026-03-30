'use strict'
// einige commentaren hier hab ich schon sie für debugging verwandet 
const fs=require('fs')
const path=require('path')
class Bot {
  constructor() {
    const filepath= path.join(__dirname,'hotel.json')
    const data= fs.readFileSync(filepath,'utf-8')
    this.dict = JSON.parse(data)
    this.AktivThema=null // unsere themen hier sind spa , buchung , restaurant, aktivitäten und zimmer
    this.letzetesThema=null //dann könnte der bot an inhalt erinnern
    this.ubrigens=[] // die restlichen themen zu bearbeiten falls die nachricht mehr themen enthält
    this.stage=0 // 0: keine conversation , 1 : nach dem ersten Antwort , 2: positive antwort...
    this.letzterStage=null
    this.currentReservierung={}
    this.nein=["nein","niemals","keinesfalls","nie","no","aufkeinenfall","ne","👎"]
    this.error =false
    this.fehler =[]
    this.buchung=["vorname","nachname","telefonnummer","mailadresse","datum","angebot","personen"]
    this.korrekturFeld=null
    this.themaModus=false // es gibt ein fall wo der benutzer das thema mit chiffern geben kann 
    this.begrussung=["hallo","hello","gutentag","gutennacht","gutenabend","hi","servus","grüßdich","grüßgott","salut"]
    this.hallo=["Hallo! Wie kann ich ihnen helfen? 😊","Grüß Sie! Was kann ich für Sie tun?👋 ","Hi! Womit darf ich Ihnen behilflich sein?🏨 "]
    this.abschied=["tschüss","aufwiedersehen","ciao","bisbald","bye","mach'sgut","bye","aufbald"]
    this.bye=["Auf Wiedersehen! 😊","Tschüss! Ich hoffe, wir plaudern bald wieder 👋 ","Bis bald! Schön,dass Sie da waren.🏨","Mach's gut und einen schönen Tag noch!😊"]
    this.wartenAufJa=false
    this.angaben={} //wenn ein vorheriger benutzer eine andere reservation machen wolle
    this.telefonProblem="" // fehler beim msg senden is aufgetreten
    this.letzteAntwort=null // ich brauche das für mein logisch
    this.vorherigeAntwort=null
}
  //diese funktion wird zufällig einen antwort wählen
  randomantwort(arr){
    return arr[Math.floor(Math.random() * arr.length)]
  }
  // diese funktion gibt ja oder nein je nach userantwort
  JaNein(msg) {
    if (/\b(ja|klar|natürlich|super|prima|yes|jawohl|doch|sicher|genau|👍)\b/.test(msg.toLowerCase().trim())) return 'ja'
    if (/\b(nein|niemals|keinesfalls|nie|no|aufkeinenfall|ne|👎)\b/.test(msg.toLowerCase().trim())) return 'nein'
    return null
  }
  Clean(msg){
    return msg.toLowerCase().trim()
  }
  //suchen nach themen in gegebenen msg
  suchenThema(msg){
    const text=msg.toLowerCase()
    const nummer={
      "1":"spa","2":"zimmer","3":"aktivitäten","4":"restaurant"
    }
    if (this.themaModus &&nummer[text]){
      this.themaModus=false
      return [nummer[text]]
    }
    const themen=[]
    for (const thema in this.dict){
      const keys=this.dict[thema].schlusselworte
      if (Array.isArray(keys) && keys.some(key =>text.includes(key))){
        this.themaModus=false
        themen.push(thema)
      }
    }
    return themen.length>0 ? themen : null
   }
  getDetails(thema){
    if(this.dict[thema].details && Array.isArray(this.dict[thema].details)){
      return this.dict[thema].details.join("\n")
    }
    return ''
  }
  getangebot(thema){
    if(this.dict[thema].angebote && Array.isArray(this.dict[thema].angebote)){
      return this.dict[thema].angebote.join("\n")
    }
    return ''
}
//uberprunfung von gegebenen namen und nachnamen 
  validateName(name){
    const valid= /^[a-zA-ZÀ-ÿ\- ]+$/ // string containing the valid caracteres
    if (!name || name.trim()===""){
        return false
    }
    return valid.test(name)
}
//uberprufung von gegebene telefonnummer
  validateNummer(num){
    const sauber=num.replace(/[\s\-().]/g,'') //' ', punkte,- und auch klammern löschen
    if(!sauber.startsWith('+')) {// nur internationale nummern werden akzeptiert werden
      return {valid:false, reason:"Die Nummer muss mit '+' beginnen(z.B:+49...)"}
    }
    if(!/^\+\d+$/.test(sauber)) { // nach dem plus zeichen werden nur chiffern akzepitiert
      return {valid:false, reason:"Die angegebene Nummer enthält ungültige Zeichen.Nur Ziffern sind erlaubt nach dem '+'."}
    }
    const digits=sauber.replace('+', '')
    if (digits.length<10 ) {return {valid:false,reason:"Die Nummer ist zu kurz."}}
    if (digits.length>15) {return {valid:false,reason:"Die Nummer ist zu lang."}}
    if ( /^(\d)\1{9,}/.test(digits)) {return {valid:false,reason:"Die Nummer wirkt künstlich(Nummern wie 1111111 sind leider ungültig)."}}// 111111,000000,222222 nicht akzeptiert
    return {valid:true}
  }
//uberprufung von mail adressen 
  validateMail(mail){
    const valid=/^[^\s@]+@[^\s@]+\.[^\s@]+$/ //at least one letter befor and after @ and letter after .
    return valid.test(mail)
  }
  //uberprufung angebotsauswahl
  //wir wissen bereits dass jedes thema angebote hat und das erste element von angebote liste ist eine meldung um ein thema zu wahlen
  validateAuswahl(thema,msg){
    const angeboteListe= this.dict[thema].angebote || [];
    const found = angeboteListe.find((a,index) => {
        if (index===0) return false
        return msg.toLowerCase().includes(a.toLowerCase())
    })
    if (found) return found 
    const num = parseInt(msg.trim());
    if (!isNaN(num) && num>=1 && num< angeboteListe.length){
        return angeboteListe[num]
    }
    return null
  }
  validateDatum(datum){ //tt.mm.jj oder tt.mm.jjjj
    const regular = /^(\d{2})\.(\d{2})\.(\d{2}|(\d{4}))$/ //regular form
    const match =datum.match(regular)
    if (!match) return false
    let [,tag, monate , jahr]= match //match [0] = die ganze match beispiel: 11.12.2025
    tag= parseInt(tag, 10)
    monate= parseInt(monate, 10)-1 // weil im js januar=0
    jahr= parseInt(jahr, 10)
    if (jahr<100) jahr +=2000 // in dem fall : tt.mm.jj
    const date = new Date(jahr,monate,tag)
    const today=new Date()
    today.setHours(0,0,0,0) // midnacht um probleme zu vermeiden
    const max =new Date()
    max.setMonth(max.getMonth()+3)
    max.setHours(0,0,0,0)
    return (
        date.getFullYear() === jahr &&
        date.getMonth() === monate &&
        date.getDate() === tag &&
        date >= today &&
        date <=max
        
    )
  }
  //uberprufung der anzahl von personen
  validatePersonen(person){
    if (!/^\d+$/.test(person)) return false // nur zahlen sollen vorhanden sein
    const num= parseInt(person,10)
    return num>0

  }
  abbrechen(msg){
    const clean=this.Clean(msg)
    //regular expression : die grenze von wort bilden wir brauchen nur nein wenn es \bnein\b
    const pattern= new RegExp(`\\b(${this.nein.join('|')})\\b`,'i')
    const result=pattern.test(clean)
    //console.log(`abbrechen: msg="${msg}", clean="${clean}", result=${result}`);
    return pattern.test(clean)
  }
  //funktion zur begrussung falls der nutzer begrusst das chat
  begrus(msg){
    const text=this.Clean(msg)
    return this.begrussung.some(wort =>text.includes(wort))
  }
  goodbye(msg){
    const text=this.Clean(msg)
    return this.abschied.some(wort =>text.includes(wort))
  }
  //start conversation
  start(){
    const antwort1 = this.randomantwort(this.dict[this.AktivThema].antwort1)
    const frage1 = this.randomantwort(this.dict[this.AktivThema].frage1)
    return `${antwort1}\n${frage1}`
  }
  abbruchUndSpeicher(msg){
    if(this.AktivThema)
    {this.letzeterStage=this.stage
    this.letzetesThema=this.AktivThema}
    this.stage=0
    this.AktivThema=null
  }
  //normal conversation flow
  flowThema(msg){
    switch(this.stage){
        case 1:
            const janein1 =this.JaNein(msg)
            if (janein1 === 'ja'){
                this.stage =2
                const antwort=this.randomantwort(this.dict[this.AktivThema].ja1)
                const details =this.getDetails(this.AktivThema)
                const frage2 = this.randomantwort(this.dict[this.AktivThema].frage2)
                return `${antwort}\n\n ${details}\n\n${frage2}`
            }else if (janein1=== 'nein'){
                const negative= this.randomantwort(this.dict[this.AktivThema].negative)
                return this.handleNext(negative)
            }else {
                return "Ich habe Sie  nicht vertanden. Können Sie bitte mit Ja oder Nein antworten "
            }
        case 2:
            const janein2 =this.JaNein(msg)
            if (janein2 === 'ja'){
                this.stage =3
                const ja2=this.randomantwort(this.dict[this.AktivThema].ja2)
                const angebote =this.getangebot(this.AktivThema)
                return `${ja2}\n${angebote}`
            }else if (janein2=== 'nein'){
                const negative= this.randomantwort(this.dict[this.AktivThema].negative)
                return this.handleNext(negative)
            }else {
                return "Bitte tragen Sie Ja oder Nein ein.  "
            }
        case 3://angebot
            if(this.abbrechen(msg)){
              this.letzterStage=this.stage
              this.stage=99
              return this.randomantwort(this.dict.nichtverstanden.stornierung)
            }
            if(msg.trim().length === 0){
              const ja2=this.randomantwort(this.dict[this.AktivThema].ja2)
              const angebote =this.getangebot(this.AktivThema) 
              const weiter=this.randomantwort(this.dict.nichtverstanden.weiter) 
              return `${weiter}\n${ja2}\n${angebote}`
            }
            const validAngebot =this.validateAuswahl(this.AktivThema, msg)
            if (!validAngebot){
                const reply= "Ich könnte das gewünschte Angebot leider nicht finden😕. Bitte wählen Sie die Nummer oder den exakten !namen aus der obigen Liste."
                const angebot=this.getangebot(this.AktivThema)
                return `${reply}\n${angebot}`
            }
            this.currentReservierung.angebot= validAngebot
            this.letzteAntwort= null
            this.letzterStage=this.stage
            if(this.angaben.vorname && this.angaben.nachname){
              this.currentReservierung.vorname=this.angaben.vorname
              this.currentReservierung.nachname=this.angaben.nachname
              this.stage=6
              return this.flowThema("")
            }
            this.stage=4
            return this.dict.reservierung_info.fragen[0]
        case 4: // vorname
            if(this.abbrechen(msg)){
              this.letzterStage=this.stage
              this.stage=99
              return this.randomantwort(this.dict.nichtverstanden.stornierung)
            }
            if(msg.trim().length === 0){
              const fragen=this.dict.reservierung_info.fragen[0] 
              const weiter=this.randomantwort(this.dict.nichtverstanden.weiter) 
              return `${weiter}\n${fragen}`
            }
            console.log(this.angaben)
            if (!this.validateName(msg)) return "Ungültiger Name. Bitte erneut Ihren Vorname eingeben" 
            this.currentReservierung.vorname=msg;
            this.angaben.vorname=msg
            this.letzterStage=this.stage
            this.stage=5
            return this.dict.reservierung_info.fragen[1]
        case 5: // Nachname
            if(msg.trim().length === 0){
              const fragen=this.dict.reservierung_info.fragen[1] 
              const weiter=this.randomantwort(this.dict.nichtverstanden.weiter) 
              return `${weiter}\n${fragen}`
            }
            if (this.abbrechen(msg)) {
              this.letzterStage=this.stage
              this.stage=99
              return this.randomantwort(this.dict.nichtverstanden.stornierung)
            }
            if (!this.validateName(msg)) return "Ungültiger Name. Bitte erneut Ihren Nachname eingeben" 
            this.currentReservierung.nachname=msg;
            this.angaben.nachname=msg
            this.letzterStage=this.stage
            this.stage=6
            return this.dict.reservierung_info.fragen[2]
        case 6: // datum von buchung
            if (this.abbrechen(msg)) {
              this.letzterStage=this.stage
              this.stage=99
              return this.randomantwort(this.dict.nichtverstanden.stornierung)
            }
            if(msg.trim().length === 0){
              const fragen=this.dict.reservierung_info.fragen[2] 
              const weiter=this.randomantwort(this.dict.nichtverstanden.weiter) 
              if (this.letzteAntwort==="nein")
              {return `${weiter}\n${fragen}`}
              else{
                return fragen
              }
            }
            if (!this.validateDatum(msg)) return "Ungültiges Datum , bitte geben Sie das Datum von die gewünschte reservierung richtig ein(von Heute bis 3 Monaten später)."
            this.currentReservierung.datum=msg
            this.letzterStage=this.stage
            this.stage=7
            return this.dict.reservierung_info.fragen[3]
        case 7://personen anzahl
            if (this.abbrechen(msg)) {
              this.letzterStage=this.stage
              this.stage=99
              return this.randomantwort(this.dict.nichtverstanden.stornierung)
            }
            if(msg.trim().length === 0){
              const fragen=this.dict.reservierung_info.fragen[3] 
              const weiter=this.randomantwort(this.dict.nichtverstanden.weiter) 
              if (this.letzteAntwort === "nein")
              {return `${weiter}\n${fragen}`}
              else{
                return fragen
              }
            }
            const val= this.validatePersonen(msg) // hier ist val ein zeichen für validation 
            if(!val) return "Versuchen Sie noch einmal eine gültige telefonnummer einzutragen ."
            const num= parseInt(msg,10)
            if (num>20){
                return "Wir können nur eine reservierung für max 20 Personen."
            }
            this.currentReservierung.personen=msg
            this.letzterStage=this.stage
            this.stage=8
            if(this.angaben.telefonnummer){
              this.currentReservierung.telefonnummer=this.angaben.telefonnummer
              this.stage=9
              return this.flowThema("")
            }
            return this.dict.reservierung_info.fragen[4]
        case 8://telefonnummer
            if (this.abbrechen(msg)) {
              this.letzterStage=this.stage
              this.stage=99
              return this.randomantwort(this.dict.nichtverstanden.stornierung)
            }
            if(msg.trim().length === 0){
              const fragen=this.dict.reservierung_info.fragen[4] 
              const weiter=this.randomantwort(this.dict.nichtverstanden.weiter) 
              return `${weiter}\n${fragen}`
            }
            //console.log(this.angaben)
            const sauber =msg.replace(/[\s\-().]/g,'')
            const validität=this.validateNummer(sauber)
            if (!validität.valid) return `Ungültige Telefonnummer:\n${validität.reason}\n\nBitte geben Sie eine gültige Nummer wie +49 170 1234567 ein 😊.`
            this.currentReservierung.telefonnummer=sauber// sauber numer speichern (ohne ' ' klammern und punkte..)
            this.angaben.telefonnummer=this.currentReservierung.telefonnummer
            this.letzterStage=this.stage
            this.stage=9
            return this.dict.reservierung_info.fragen[5]
        case 9://mail
            if(this.angaben.mailadresse){
              this.currentReservierung.mailadresse=this.angaben.mailadresse
              this.letzterStage=this.stage
              this.stage=10
              const zusammenfassung= Object.entries(this.currentReservierung).map(([k,v]) => `${k}: ${v}`).join('\n')
              const antwort= `hier sind Ihre Angaben \n${zusammenfassung} \nMöchten Sie vielleicht etwas noch änderen?`
              return antwort
            }
            if (this.abbrechen(msg)) {
              this.letzterStage=this.stage
              this.stage=99
              return this.randomantwort(this.dict.nichtverstanden.stornierung)
            }
            if(msg.trim().length === 0){
              return this.dict.reservierung_info.fragen[5]
            }
            //console.log(this.angaben)
            if (!this.validateMail(msg)) return "Ungültige Mailadresse , bitte überprufen ihre angabe sie noch einmal."
            this.currentReservierung.mailadresse=msg
            this.angaben.mailadresse=msg
            const zusammenfassung= Object.entries(this.currentReservierung).map(([k,v]) => `${k}: ${v}`).join('\n')
            const antwort= `hier sind Ihre Angaben \n${zusammenfassung} \nMöchten Sie vielleicht etwas noch änderen?`
            this.letzeterStage=this.stage
            this.stage=10
            return antwort
        case 10:
          const response =this.JaNein(msg)
          if (response ==='nein'){
        
            this.speichernReservierung()
            let reply="✅ Super! Eine SMS-Bestätigung wurde versendet.Ihre Reservierung ist erfolgreich gespeichert😊."//}
            if(this.ubrigens.length>0){
              this.AktivThema=this.ubrigens.shift()
              this.stage= 1
              return `${reply}\n\nWir wechseln nun zum nächsten Thema:\n${this.start()} `
            }
            else
            {this.stage=0
            this.AktivThema=null
            return `${reply}\n\n${this.randomantwort(this.dict.reservierung_info.positive_antworten)}\nBrauchen Sie vielleicht noch etwas?`}
          }
          if(response==='ja'){
            this.error= true
            this.stage=11
            return "Welches feld möchten Sie änderen? Bitte geben sie die zum andern gewunschten felden:\n " +this.buchung.join(', ')+ "\n\n🛑HINWEIS : nur richtig angegeben felder werden betrachtet dann wir die reservierung automatisch gespeichert. "
          }
          return "Bitte antworten sie mit Ja oder Nein. Möchten sie etwas änderen?"
        case 11:
          const feld=this.korrekturFeld
          let valid=false
          const wert = msg.trim()
          if (!feld){
            const gewunschten=msg.toLowerCase().split(/\s+/).filter(g =>this.buchung.includes(g))
            if (gewunschten.length===0){
                return `Bitte erneut ein gültiges Feld ein: ${this.buchung.join(', ')}.`
              }
            this.fehler=gewunschten
            this.korrekturFeld=this.fehler[0]
            return `Bitte geben Sie den neuen Wert für "${this.korrekturFeld}" ein.`}
          else{
            switch (feld.toLowerCase()){
              case 'vorname':
              case 'nachname':
                valid=this.validateName(wert)
                break
              case 'datum':
                valid=this.validateDatum(wert)
                break
              case 'telefonnummer':
                valid=this.validateNummer(wert).valid
                break
              case 'mailadresse':
                valid=this.validateMail(wert)
                break
              case 'personen':
                valid=this.validatePersonen(wert)
                break
              case 'angebot':
                valid=!!this.validateAuswahl(this.AktivThema,wert)
                break
              default:
                return `Unbekanntes Feld "${feld}" .Bitte geben Sie eines der folgenden Felder an :\n ${this.buchung.join(', ')}`
            }
          }
        
        if(!valid){
            return `Ungültiger Wert für "${feld}".Bitte erneut eingeben.`
          }
        this.currentReservierung[feld]=wert
        this.angaben[feld]=wert
        //console.log(this.angaben)
        this.fehler=this.fehler.filter(f => f!==feld)//korrigierte feld löschen
        if (this.fehler.length >0){
          this.korrekturFeld=this.fehler[0]
          return `Feld "${feld}" Korrigiert.\n Bitte geben sie den neuen Wert für "${this.korrekturFeld}" ein. `
        }
        this.korrekturFeld=null
        this.error =false
        this.speichernReservierung()
        let reply="✅ Super! Eine SMS-Bestätigung wurde im kurzen moment versendet.Ihre Reservierung ist erfolgreich gespeichert😊."
        if(this.ubrigens.length >0){
          this.AktivThema=this.ubrigens.shift()
          this.stage=1
          this.currentReservierung={}
          return `${reply}\n\nAlle Angaben sind aktualisiert und gespeichert.\n\nWir wechseln nun zum nächsten Thema:\n${this.start()}`
      
        }else
        { 
          this.stage=9
          this.AktivThema=null
          this.currentReservierung={}
          return ` ${reply}\n\nAlle Angaben sind aktualisiert und gespeichert.Gibt es sonst noch etwas, wobei ich helfen kann?` }
        case 99://wenn der user die reservation(case4-9) storinieren 
          return this.handleconfirmation(msg)

    
  }
}

  //nicht verstanden function
  nicht(){
    this.themaModus=true
    const antwort1 = this.randomantwort(this.dict.nichtverstanden.antwort1)
    const frage1 = this.randomantwort(this.dict.nichtverstanden.frage1)
    const gelegenheit= this.dict.nichtverstanden.gelegenheiten.join('\n')
    return `${antwort1}\n${frage1}\n${gelegenheit}`
  }
  initial(msg){
    if (this.begrus(msg) && this.stage==0 ){
      return this.randomantwort(this.hallo)
    }
    const detected= this.suchenThema(msg)
    // wir haben keine thema gefunden
    if (!detected ||detected.length ===0){
      return this.nicht()
    }
    //viele thema gefunden
    if(detected.length>1){
        this.AktivThema=detected[0]
        this.ubrigens=detected.slice(1)
   }
   else{//nur ein thema vorhanden ist 
      this.AktivThema= detected[0]
      this.ubrigens=[]
  }
  //nur ein thema vorhanden ist 
  this.stage=1
  return this.start()
}
  speichernReservierung(){ 
    const dateiPath= path.join(__dirname,'res.json')
    const vorherigen=fs.readFileSync(dateiPath,'utf-8')
    //console.log(vorherigen)
    let daten=JSON.parse(vorherigen)
    const aktuelle={
      ...this.currentReservierung,timestamp:new Date().toISOString(),smsStatus:this.telefonProblem || "Nicht versendet"
    }
    daten.push(aktuelle)
    //console.log(daten)
    fs.writeFileSync(dateiPath,JSON.stringify(daten,null,2), 'utf-8')
    this.sendSMSconfirmation()
    this.currentReservierung={}
  }
  handleNext(negative){
    if(this.ubrigens.length>0){
      this.AktivThema=this.ubrigens.shift()
      this.stage= 1
      return `Wir wechseln nun zum nächsten Thema:\n${this.start()} `
    }
    this.abbruchUndSpeicher()   
    return negative
  }
  
//normalerweise ist diese fonction async weil wir werden auf eine api request warten aber wir haben das nicht im kurs gesehen 
sendSMSconfirmation(){
  const text=`✅ Reservierungsbestätigung:\nName: ${this.currentReservierung.vorname} ${this.currentReservierung.nachname}\nDatum: ${this.currentReservierung.datum}\nAngebot: ${this.currentReservierung.angebot}\nPersonen: ${this.currentReservierung.personen}`
  const token = "25653:d3e97f61e6a7cc8cd2ed18434f80d885";
  
  var postObj = {
      sender_id: "WELLNESS1",
      text: text,
      service_code: 'direct',
      phone: this.currentReservierung.telefonnummer,
      delivery_at: '0',
      is_unicode: true,
      callback_data: "123456",
      voice_lang: "DE"
  };
  
  var postdata = JSON.stringify(postObj);
  
  const https = require('https');
  const options = {
      hostname: 'api.lox24.eu',
      path: '/sms',
      method: 'POST',
      headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postdata),
          'X-LOX24-AUTH-TOKEN': token
      }
  }
  
  const req = https.request(options, res => {
      if (res.statusCode == 201) {
          this.telefonProblem="✅ SMS erfolgreich gesendet.";
          console.log("Success: code = 201 - sms resource created");
          res.on('data', d => { process.stdout.write(d) })
      }
      else if (res.statusCode == 400) {
        this.telefonProblem="Bitte überprüfen Sie die eingegebene Telefonnummer."
         console.log("Error: code = 400 - Invalid input");
      }
      else if (res.statusCode == 401) {
        this.telefonProblem="Es gab ein Problem mit dem SMS-Dienst. Bitte versuchen Sie es später erneut."
      console.log("Error: code = 401 - Client ID or API key isn't active or invalid!");}
      else if (res.statusCode == 402) {
        this.telefonProblem="Der SMS-Dienst ist momentan nicht verfügbar. Bitte wenden Sie sich an den Support."
        console.log("Error: code = 402 - There are not enough funds on your account!");
      }
      else if (res.statusCode == 403) {
        this.telefonProblem="Es gab ein technisches Problem beim Versenden der SMS. Bitte prüfen Sie Ihre Telefonnummer."
        console.log("Error: code = 403 - Account isn't activated. Please wait or contact to support!");
      }
  })
  
  req.on('error', error => {
      this.telefonProblem=error
  })
  req.write(postdata);
  req.end();
}
handleconfirmation(msg){
  const ant =this.JaNein(msg)
  this.vorherigeAntwort=this.letzteAntwort
  this.letzteAntwort = ant
  if (ant==='ja'){
    this.stage=0
    this.AktivThema=null
    this.letzterStage=null
    this.currentReservierung={} //reservierung stornieren 
    return this.randomantwort(this.dict.nichtverstanden.abbruch)
  }else if(ant==='nein'){
    if(this.letzterStage === 3){
      this.stage=3
      const ja2=this.randomantwort(this.dict[this.AktivThema].ja2)
      const angebote =this.getangebot(this.AktivThema) 
      const weiter=this.randomantwort(this.dict.nichtverstanden.weiter)
      return `${weiter}\n${ja2}\n${angebote}`
    }
    this.stage=this.letzterStage
    //console.log("Stage:", this.stage);
    //console.log("Fragen Länge:", this.dict.reservierung_info.fragen.length);
    const fragenIndex= this.stage-4
    if (fragenIndex<0 || fragenIndex>=this.dict.reservierung_info.fragen.length){
      this.stage=4
      return this.flowThema("")

    }
    const feld=['vorname','nachname','datum','personen','telefonnummer','mailadresse'][fragenIndex]
    if(this.angaben[feld] || this.currentReservierung[feld]){
      this.stage+=1
      this.letzeterStage=null
      return this.flowThema("")
    }
    const weiter=this.randomantwort(this.dict.nichtverstanden.weiter) 
    const fragen=this.dict.reservierung_info.fragen[fragenIndex] //die erste frage bezieht sich mit Vorname (stage4)
    return `${weiter}\n${fragen}`
  }else{
    return this.randomantwort(this.dict.nichtverstanden.stornierung)
  }

  }
  //nachrichten verwaltung
getMessage(msg) {
  const nachricht = this.Clean(msg);
  //stornierung oder Zusagen phase
  if (this.stage === 99)   {
    return this.handleconfirmation(nachricht);
  }
  //abschieden
  if (this.goodbye(nachricht)) {
    this.stage= 0;
    this.AktivThema= null;
    return this.randomantwort(this.bye);
  }
  // Begrüßung
  if (this.begrus(nachricht) && this.stage === 0) {
    return this.randomantwort(this.hallo);
  }
  // unserer normaler Flow
  if (this.stage > 0) {
    return this.flowThema(nachricht);
  }
  //kein thema ist erkennt
  const detected = this.suchenThema(nachricht);
  if (!detected || detected.length === 0) {
  const janein = this.JaNein(msg)
  if (janein === "nein") {
    return "Alles klar 😊. Wenn Sie etwas brauchen, sagen Sie einfach Bescheid!"
  }
  return this.nicht()
}
  if (detected.length > 1) {
    this.AktivThema = detected[0];
    this.ubrigens = detected.slice(1);
  } else {
    this.AktivThema = detected[0];
    this.ubrigens = [];
  }
  this.stage = 1;
  return this.start();
}
}
module.exports = Bot;
