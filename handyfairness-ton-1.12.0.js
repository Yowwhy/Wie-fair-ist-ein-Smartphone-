(() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const toggle = document.getElementById("site-sound");
  if (!Audio || !toggle) return;

  // Edited from Mediasaur, Mouse_Click_1 (Freesound 788933, CC0 1.0).
  const pcm = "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AgDm/9z/6v/n/9j/7P/0/+f/5P/t//z/DgAPAAkAGQAkACMAEwALAA4ABQASACcAIwApACUADgABAAAA+f/x//D/2P/K/+X/3v/T/93/4f/j/+T/2f/d/wkAEgD7//n/FAAcABIAAAD4/wgADgAKAAsAEAASAAMABQAHAPn/+f/9//f/+f8MAA0ABwD7/+v/9P/7//T/+v8QAAUA+v/9/wAABQAAAAAABwAJABcAGgAbACgAFgD///L/9v8DAP7/9P/8/xAADgDr/+7/AwALAP3//v8OABgAGwAeACQAGwAVABQABgAAABgAGQAFAA8AEwAGAAkAAwDw//H/+P/4/wIABQAHAAAA/P8EAAoAAQDw/+f/+v8HAPX/7P/s//T/+f/m//L/8P/d/+z/+P8AAPj/+f/9//f/6f/v/xMAEgDy//H//f8HAAQAAAD3/wMAEgAHAAEACQAeACAAHwAOAP///v/7//X/5//0/wAA9f/r//H/9v/j/+D/6v/o/9v/0//q//T/8//3//z/CAAJAAwAHwAkABoAHgAXAA8AGQAYABMAEQAIAPr/9P////7//P8KAA4AAADx//X/DQAVABAADAAVABsADgAJAAwABQAAAPf/+/8BAPz/BAATAA0A+f/6/wgAAgD1/+n/8v8EAPz/8////wkAAwD8//H/8f///wcADQACAAMADQD///T/AAAJAAAA9//4/w0AFgADAPr//f/4//T//f8AAPn/+f8FAAAA+P/1//z/AAD9//z/9f/r/+//AAAJAAAA9//8/wAAAQAQAB4AFwAIAAoAEgASAAAA7//3//z/8//m/+X/6//v//T/8//6/wMACAAHAAcAFQAZABAADAAQABMACgD///j/9v/0//X//f8CAAEA///7//j/9f/w/+3/8f/0//P/+v8AAPr/9v8EAAoAAwACAAYABwAHAAgAAwACAAMABAABAP//+//y//z/+//0//7/AgAFAAoAAAD4/wAACgAPAAsABQAIAAkABAADAAUABwAAAAAABAAGAAMAAQD+//z//v/3//D/+P/6//b/+P/+/wUACAAFAAEAAAABAP3/+v8AAAUAAQAAAAEA/f/7/wAAAwAAAAcACwAFAAIABwALAAQA/P/8//v/9P/z//b/8P/u//X/+v/3//P/9v/5//j//f8CAAQABgALABUAGQAZABQAEQATABIADgANAA0ACgAJAA4ACwADAAIA///7//v//P8AAAIA/P/5//v/+f/0//L/9//9////AAAAAAAA///+/wAAAAABAAQABwAFAAMAAQAAAAAAAgACAAMAAgADAAUABQAEAAEA/v/5//T/+f/+//j/8//6//z/+P/3//v/+f/z//n/AQD8//b//P8EAAQAAgAAAAAAAAD8//v/AAD///v//P/5//j/9v/2//r//f/7//3/AQAAAPz//v8BAAAA/v/+/wIAAwAAAP//AQAFAAAA/v8BAAUACQAMAA0ACwAGAAcACwAJAAYABAADAAIAAgACAP7//P/8//z/+v/7//7////8//v///8AAAAABQAJAAgACAAJAAoABgAFAAcAAgD7//z/AAD+//j//P8CAAAAAAAAAAEABAACAAMABQABAP//AgACAP///P/6//v//f/6//n/9//2//n//P/6//j/9//6//3///8AAP//AAADAAIAAwACAAAA/P/+//7/+//8/wEAAAD7//7/AgD+//z/AAABAAAA//8CAAwAEQARAA0ABwACAPz/+P/5//z//P/+/wAA/v/z/+7/9P/2//T/+f8AAAkADgASABYAFwAQAAcABgALABEAEAAKAAYAAAD1/+n/4f/b/9n/3v/p//L/+f///wMABQAGAAcADQAUABYAGgAcABwAHAAWAA0ABAD8//b/9//4//b/9//5//f/9v/0//H/9f/9/wQACAAKAA8AEAAOAAsABQABAP///v/+//3/+f/2//b/9P/z//T/9//3//f/+//8//z//v8DAAUABAAFAAUABAAFAAcACwAMAAkABwAHAAUAAgADAAIAAgAAAPv/+P/4//r/+//9//3//v/+//3//f8AAAAA/v/+/wAAAQABAAAAAAAAAAEAAgAAAAAAAgADAAMAAwAEAAYABgAEAAIAAQAAAAAAAAAAAP///////////f/9//3//f/9//3//v///wAAAAAAAAEAAgABAAAAAgADAAIAAAACAAMAAgABAAAA///+//3//v/+//7//v/+//7//v/+////AAAAAAAAAAABAAAAAQABAAEAAgABAAEAAQABAAAAAAABAAEAAAAAAAAAAAD////////+//3//f/+//7//v/9//7//v/+////AAAAAAAAAQABAAEAAgACAAIAAgACAAMAAwADAAMAAwADAAIAAQABAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////8AAP////8AAP//////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  const controls = 'button, a[href], summary, [role="button"], [role="tab"], input[type="button"], input[type="submit"], input[type="reset"], input[type="checkbox"], input[type="radio"]';
  let context;
  let sample;
  let enabled = false;

  function makeSample() {
    const bytes = atob(pcm);
    const buffer = context.createBuffer(1, bytes.length / 2, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) {
      const value = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8);
      channel[i] = (value < 32768 ? value : value - 65536) / 32768;
    }
    return buffer;
  }

  function play() {
    if (!enabled || context?.state !== "running" || !sample) return;
    const source = context.createBufferSource();
    source.buffer = sample;
    source.connect(context.destination);
    source.onended = () => source.disconnect();
    source.start();
  }

  function unlock() {
    if (!enabled) return;
    if (context?.state === "running") {
      play();
      return;
    }
    try {
      context ??= new Audio();
      sample ??= makeSample();
      context.resume().then(play, () => {
        enabled = false;
        toggle.setAttribute("aria-pressed", "false");
      });
    } catch {
      enabled = false;
      toggle.setAttribute("aria-pressed", "false");
    }
  }

  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    enabled = !enabled;
    toggle.setAttribute("aria-pressed", String(enabled));
    if (enabled) unlock();
  });

  document.addEventListener("click", event => {
    const control = event.target.closest?.(controls);
    if (!control || control === toggle || control.matches(":disabled, [aria-disabled=true]")) return;
    unlock();
  }, true);

  document.addEventListener("change", event => {
    if (event.target.matches?.('select, input[type="range"]')) unlock();
  });

  document.addEventListener("keydown", event => {
    if (!event.repeat && (event.key === "Enter" || event.key === " ") &&
        event.target.matches?.('[data-country][role="button"]')) unlock();
  }, true);
})();
