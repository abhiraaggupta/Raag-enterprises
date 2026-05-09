/* main.js - polished, safe, no-api setup */

/* --------- Sun & Moon (IST based) --------- */
(function(){
  const SUN = document.getElementById('sun');
  const MOON = document.getElementById('moon');
  const STARS = document.getElementById('stars');
  const EFF_EL = document.getElementById('solarEfficiency');
  let sunInterval = null;

  function istNow() {
    const d = new Date();
    const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
    return new Date(utc + (3600000 * 5.5));
  }

  function updatePositions() {
    const now = istNow();
    const hourDecimal = now.getHours() + now.getMinutes()/60;
    // sun position from 6 to 18 mapped to 0..100%
    let pos = ((hourDecimal - 6) / 12) * 100;
    pos = Math.max(0, Math.min(100, pos));
    if (SUN) SUN.style.left = pos + '%';
    if (MOON) MOON.style.left = ((pos + 50) % 100) + '%';
    if (STARS) STARS.style.opacity = (hourDecimal >= 19 || hourDecimal <= 5) ? '0.7' : '0';
    if (EFF_EL) EFF_EL.innerText = (5 + Math.random()*0.35).toFixed(2);
  }

  updatePositions();
  sunInterval = setInterval(updatePositions, 60000); // every minute
})();

/* --------- Utility: show loader text with typing-like dots (clean) --------- */
function startPrep(elementId, durationMs) {
  const el = document.getElementById(elementId);
  if (!el) return { stop: ()=>{} };
  el.style.display = 'block';
  let pct = 0;
  const fill = el.parentElement.querySelector('.progressFill');
  let dots = 0;
  el.textContent = 'Preparing expert solar analysis';
  const dotInterval = setInterval(()=> {
    dots = (dots+1)%4;
    el.textContent = 'Preparing expert solar analysis' + '.'.repeat(dots);
  }, 500);

  const progInterval = setInterval(()=> {
    pct += (100 / (durationMs/200));
    if (fill) fill.style.width = Math.min(100, pct) + '%';
  }, 200);

  const timeout = setTimeout(()=> {
    // done
    clearInterval(dotInterval);
    clearInterval(progInterval);
    if (fill) fill.style.width = '100%';
    el.textContent = 'Ready';
  }, durationMs);

  return {
    stop: ()=>{
      clearInterval(dotInterval);
      clearInterval(progInterval);
      clearTimeout(timeout);
      if (fill) fill.style.width = '100%';
      el.style.display = 'none';
    }
  }
}

/* --------- Check Efficiency: consent -> geolocation -> open ChatGPT tab --------- */
(function(){
  const consentContinue = document.getElementById('consentContinue');
  const consentCancel = document.getElementById('consentCancel');
  const consentCard = document.getElementById('consentCard');
  const prepCard = document.getElementById('prepCard');
  const loaderText = document.getElementById('loaderText');
  const progressFill = document.getElementById('progressFill');

  if (consentContinue) {
    consentContinue.addEventListener('click', ()=> {
      // hide consent, show prep UI
      consentCard.style.display = 'none';
      prepCard.style.display = 'block';
      loaderText.innerText = 'Preparing expert solar analysis...';
      progressFill.style.width = '0%';

      // ask for location
      if (!navigator.geolocation) {
        loaderText.innerText = 'Location not supported by browser. Opening AI with India average...';
        setTimeout(()=> openChatWithLocation(null), 1200);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          // run small loader then trigger ChatGPT tab with prompt
          const prep = startPrep('loaderText', 1800);
          setTimeout(()=> {
            prep.stop();
            openChatWithLocation(pos.coords);
          },1800);
        },
        (err) => {
          // denied or error: fallback to India
          loaderText.innerText = 'Location denied. Using India average...';
          setTimeout(()=> openChatWithLocation(null), 1400);
        },
        { timeout: 20000 }
      );
    });
  }

  if (consentCancel) {
    consentCancel.addEventListener('click', ()=> {
      // user cancelled - go back
      consentCard.querySelector('p').textContent = 'You cancelled. You can try again when ready.';
    });
  }

  function guessState(lat, lon) {
    // Very rough bounding boxes for a few states to make prompt better (no API)
    if (lat == null || lon == null) return 'India';
    // Jharkhand approx lat 22-24, lon 83-88
    if (lat >= 21.5 && lat <= 25 && lon >= 83 && lon <= 87.6) return 'Jharkhand';
    // Bihar approx lat 24-27, lon 83-88
    if (lat >= 24 && lat <= 27.5 && lon >= 83 && lon <= 88) return 'Bihar';
    // Uttar Pradesh approx
    if (lat >= 23 && lat <= 31 && lon >= 77 && lon <= 84) return 'Uttar Pradesh';
    // West Bengal approx
    if (lat >= 21 && lat <= 27 && lon >= 87 && lon <= 90) return 'West Bengal';
    // Chhattisgarh approx
    if (lat >= 17 && lat <= 24 && lon >= 80 && lon <= 84) return 'Chhattisgarh';
    return 'India';
  }

  window.openChatWithLocation = function(coords) {
    let lat = null, lon = null;
    if (coords && coords.latitude !== undefined) {
      lat = coords.latitude;
      lon = coords.longitude;
    }
    const state = guessState(lat, lon);
    // Detailed fixed prompt (Hindi) — final prompt used
    const prompt = `
आप एक भारत के सोलर विशेषज्ञ हैं।

यूज़र की लोकेशन:
Latitude: ${lat !== null ? lat.toFixed(6) : 'Not provided'}
Longitude: ${lon !== null ? lon.toFixed(6) : 'Not provided'}
State: ${state}
Country: India

कृपया निम्न जानकारी सरल हिंदी में बताइए:
1) इस क्षेत्र की सोलर एफिशिएंसी और औसत धूप घंटे।
2) यदि निम्न capacities इंस्टाल की जाएं: 3kW,4kW,5kW,6kW,7kW,8kW,9kW,10kW,12kW,15kW,20kW — तो
   - रोज़ (units)
   - महीने (units)
   - साल (units)
3) हर capacity के लिए अलग से बताइए:
   - On-grid
   - Off-grid
   - Hybrid

आखिर में यूज़र से पूछें: "Can I translate this into English or Hinglish?"
`;
    // open new tab with chatgpt.com and prompt prefilled (user will press send)
    const url = 'https://chatgpt.com/?q=' + encodeURIComponent(prompt);
    window.open(url, '_blank');
    // reset UI
    const consent = document.getElementById('consentCard');
    if (consent) consent.style.display = 'block';
    const prep = document.getElementById('prepCard');
    if (prep) prep.style.display = 'none';
  };

})();

/* --------- Home Load Calculator logic (dynamic rows + prompt) --------- */
(function(){
  // add rows on home-load-calculator page
  const addRowBtn = document.getElementById('addRow');
  const submitBtn = document.getElementById('submitAppliances');
  const list = document.getElementById('applianceList');
  const template = document.getElementById('applianceRow');

  if (addRowBtn && list && template) {
    function addRow(name='',watt='',hours='',count='1') {
      const node = template.content.cloneNode(true);
      const row = node.querySelector('.appliance-row');
      row.querySelector('.name').value = name;
      row.querySelector('.watt').value = watt;
      row.querySelector('.hours').value = hours;
      row.querySelector('.count').value = count;
      list.appendChild(row);

      row.querySelector('.removeRow').addEventListener('click', ()=> {
        row.remove();
      });
    }

    // default one row
    addRow();

    addRowBtn.addEventListener('click', ()=> addRow());
  }

  if (submitBtn) {
    submitBtn.addEventListener('click', ()=> {
      const rows = document.querySelectorAll('.appliance-row');
      if (!rows || rows.length === 0) {
        alert('Please add at least one appliance');
        return;
      }

      // collect data
      const entries = [];
      rows.forEach(r => {
        const name = r.querySelector('.name').value.trim();
        const watt = r.querySelector('.watt').value.trim();
        const hours = r.querySelector('.hours').value.trim();
        const count = r.querySelector('.count').value.trim();
        if (!name || !hours || !count) {
          // required
        }
        entries.push({name,watt,hours,count});
      });

      // show loader UI
      const loader = document.getElementById('loaderCalc') || document.getElementById('loaderCalc');
      const loaderText = document.getElementById('loaderTextCalc') || document.getElementById('loaderTextCalc');
      const loaderCard = document.getElementById('loaderCalc') || document.getElementById('loaderCalc');
      // use the prep-card UI
      const prepCard = document.getElementById('loaderCalc');
      if (prepCard) {
        prepCard.style.display = 'block';
        const lt = document.getElementById('loaderTextCalc');
        if (lt) lt.innerText = 'You are going to talk with our expert Collapse AI, Raag Enterprises AI with ChatGPT';
        const fill = document.getElementById('progressFillCalc');
        if (fill) fill.style.width = '30%';
      }

      // build prompt
      let applianceText = '';
      entries.forEach((e,i)=>{
        applianceText += `${i+1}. Appliance Name: ${e.name || 'N/A'} | Count: ${e.count || '1'} | Hours/day: ${e.hours || '0'} | Watt: ${e.watt || 'Not given'}\n`;
      });

      const prompt = `
आप एक भारतीय सोलर कंसल्टेंट हैं।

यूज़र ने निम्नलिखित उपकरण की जानकारी दी है:
${applianceText}

कृपया (सरल हिंदी में):
1) यदि Watt न दिया गया हो तो मानक मान ग्रहण करके per day / month / year units निकालें।
2) अनुमानित बिजली बिल (₹) per day / month / year बताएं (₹/unit assume 8 रूपये, बताएं कि आपने किस rate सुना है)।
3) सुझाव दें: On-grid / Off-grid / Hybrid और किस capacity (3kW,4kW,5kW,6kW,7kW,8kW,9kW,10kW,12kW,15kW,20kW) से बिल लगभग ₹0 आ सकता है।
अंत में पूछें: "Can I translate this into English or Hinglish?"
`;

      // open ChatGPT tab prefilled
      window.open('https://chatgpt.com/?q=' + encodeURIComponent(prompt), '_blank');

      // reset progress after small delay
      setTimeout(()=> {
        if (prepCard) prepCard.style.display = 'none';
        if (document.getElementById('progressFillCalc')) document.getElementById('progressFillCalc').style.width = '100%';
      },2200);
    });
  }

})();
