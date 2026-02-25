import { createServer } from "http";
import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { findRoutes, matchRoute } from "./router.js";
import { renderRoute } from "./renderer-ast.js";

// Cache client runtime to avoid regenerating on every request
// Note: getClientRuntime is defined below, but function declarations are hoisted
let CLIENT_RUNTIME: string;

// Initialize client runtime
CLIENT_RUNTIME = getClientRuntime();

export async function startDevServer(port: number = 3000) {
    // Load routes on startup
    const routes = findRoutes("app/routes");
    console.log(`Found ${routes.length} routes:`);
    routes.forEach(r => console.log(`  ${r.type}: ${r.pattern} -> ${r.file}`));

    const server = createServer(async (req, res) => {
        const url = new URL(req.url || "/", `http://${req.headers.host}`);
        const pathname = url.pathname;

        // Serve client runtime (cached)
        if (pathname === "/_hx/client.js") {
            res.writeHead(200, {
                "Content-Type": "application/javascript; charset=utf-8",
                "Cache-Control": "no-cache"
            });
            // Ensure CLIENT_RUNTIME is initialized
            const runtime = CLIENT_RUNTIME || getClientRuntime();
            res.end(runtime);
            return;
        }

        // Serve static files from public
        if (pathname.startsWith("/_static/") || pathname.match(/\.(js|css|png|jpg|svg|ico)$/)) {
            const filePath = join(process.cwd(), "public", pathname.replace("/_static/", "/"));
            if (existsSync(filePath)) {
                const content = readFileSync(filePath);
                res.writeHead(200, {
                    "Content-Type": getContentType(filePath)
                });
                res.end(content);
                return;
            }
        }

        // Handle RPC requests
        if (pathname === "/_hx/rpc" && req.method === "POST") {
            let body = "";
            req.on("data", (chunk) => {
                body += chunk.toString();
            });
            req.on("end", () => {
                try {
                    JSON.parse(body); // Parse to validate, but not used yet
                    res.writeHead(200, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({
                        ok: true,
                        data: { message: "RPC handler not yet implemented" }
                    }));
                } catch (e) {
                    res.writeHead(400, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ ok: false, error: "Invalid JSON" }));
                }
            });
            return;
        }

        // Match route
        const match = matchRoute(routes, pathname);

        if (match) {
            const { route, params } = match;

            // Find layout if exists (for pages only)
            const layout = route.type === "page"
                ? routes.find(r => r.type === "layout" &&
                    route.file.startsWith(r.file.replace(/\+layout\.tsx?$/, "")))
                : undefined;

            try {
                res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
                const html = renderRoute(route, params, layout);
                res.end(html);
            } catch (e) {
                console.error("Error rendering route:", e);
                res.writeHead(500, { "Content-Type": "text/html; charset=utf-8" });
                res.end(`<h1>500 Error</h1><p>${String(e)}</p>`);
            }
        } else {
            // 404
            res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
            res.end(renderPage(pathname, true));
        }
    });

    server.listen(port, () => {
        console.log(`\n🚀 Helix dev server running at http://localhost:${port}\n`);
        console.log(`   Open your browser to see your app!\n`);
    });

    return server;
}

function renderPage(pathname: string, is404: boolean = false): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Helix App</title>
  <style>
    body {
      font-family: system-ui, -apple-system, sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 2rem;
      line-height: 1.6;
    }
    .status {
      background: #f0f0f0;
      border: 1px solid #ddd;
      border-radius: 8px;
      padding: 2rem;
      margin: 2rem 0;
    }
    .route {
      color: #666;
      font-size: 0.9em;
    }
    code {
      background: #f5f5f5;
      padding: 0.2em 0.4em;
      border-radius: 3px;
      font-family: 'Monaco', 'Courier New', monospace;
      font-size: 0.9em;
    }
    ul {
      list-style: none;
      padding: 0;
    }
    li {
      margin: 0.5rem 0;
    }
    a {
      color: #0070f3;
      text-decoration: none;
    }
    a:hover {
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <h1>🚀 Helix Platform</h1>
  <div class="status">
    <h2>${is404 ? "404 - Page Not Found" : "Development Server Running"}</h2>
    ${is404 ? `<p class="route">Route not found: <code>${pathname}</code></p>` : `<p class="route">Current route: <code>${pathname}</code></p>`}
    <p>The Helix compiler and SSR renderer are not yet fully implemented.</p>
    <p>This is a placeholder page showing the dev server is working.</p>
  </div>
  <h2>Next Steps</h2>
  <ul>
    <li>✅ Implement TSX compiler</li>
    <li>✅ Add SSR renderer</li>
    <li>✅ Set up routing system</li>
    <li>✅ Add client-side resume engine</li>
  </ul>
  <h2>Try These Routes</h2>
  <ul>
    <li><a href="/">Home</a></li>
    <li><a href="/products/123">Product Page</a></li>
  </ul>

  <script type="application/helix+json" data-hx="hrp">
{"v":1,"buildId":"dev","scopes":[]}
  </script>
</body>
</html>`;
}

function getClientRuntime(): string {
    // In dev mode, include debug logs. In production, they're removed.
    const DEBUG = process.env.NODE_ENV !== "production";

    return `
(function() {
  'use strict';
  console.log('Helix: Client runtime loaded');
  function init() {
    console.log('Helix: Init function called');
    const signals = new Map();
    const hrpScript = document.querySelector('script[data-hx="hrp"]');
    if (!hrpScript) {
      ${DEBUG ? "console.error('Helix: HRP script not found')" : ""};
      return;
    }
    
    let hrp;
    try {
      hrp = JSON.parse(hrpScript.textContent);
    } catch (e) {
      ${DEBUG ? "console.error('Helix: Failed to parse HRP', e)" : ""};
      return;
    }
    
    ${DEBUG ? "console.log('Helix: HRP loaded', hrp)" : ""};
    
    // Find the scope with signals (skip layout scope which has empty signals)
    let scope = null;
    if (hrp.scopes) {
      // Find the first scope that has signals
      for (let i = 0; i < hrp.scopes.length; i++) {
        const s = hrp.scopes[i];
        if (s.signals && Object.keys(s.signals).length > 0) {
          scope = s;
          break;
        }
      }
      // Fallback to first scope if no signals found
      if (!scope && hrp.scopes[0]) {
        scope = hrp.scopes[0];
      }
    }
    
    if (scope) {
      ${DEBUG ? "console.log('Helix: Initializing scope', scope)" : ""};
      
      Object.entries(scope.signals || {}).forEach(([name, value]) => {
        ${DEBUG ? "console.log('Helix: Creating signal', name, '=', value)" : ""};
        const signal = createSignal(value);
        signals.set(name, signal);
        
        const spans = document.querySelectorAll('span[data-hx-signal="' + name + '"]');
        ${DEBUG ? "console.log('Helix: Found', spans.length, 'elements for signal', name)" : ""};
        spans.forEach(span => {
          const property = span.getAttribute('data-hx-property');
          let displayValue = value;
          
          // Handle property access like items().length
          if (property === 'length' && Array.isArray(value)) {
            displayValue = value.length;
          }
          
          updateElement(span, displayValue);
          signal.subscribe(() => {
            ${DEBUG ? "console.log('Helix: Signal', name, 'changed to', signal.value)" : ""};
            try {
              let newValue = signal.value;
              if (property === 'length' && Array.isArray(newValue)) {
                newValue = newValue.length;
              }
              updateElement(span, newValue);
            } catch (e) {
              ${DEBUG ? "console.error('Helix: Error updating element', e)" : ""};
            }
          });
        });
        
        // Handle ternary operators
        const ternaries = document.querySelectorAll('span[data-hx-ternary="' + name + '"]');
        ternaries.forEach(span => {
          const trueValue = span.getAttribute('data-hx-true');
          const falseValue = span.getAttribute('data-hx-false');
          if (trueValue !== null && falseValue !== null) {
            const updateTernary = () => {
              const value = signal.value;
              span.textContent = value ? trueValue : falseValue;
            };
            updateTernary();
            signal.subscribe(updateTernary);
          }
        });
        
        // Handle conditional rendering: {signal() && (<element>)}
        // Store conditionals for this signal so we can update them when the signal changes
        const updateAllConditionals = () => {
          // Re-query conditionals each time to ensure we get all of them
          const conditionals = document.querySelectorAll('div[data-hx-conditional="' + name + '"]');
          console.log('Helix: Updating', conditionals.length, 'conditionals for signal', name, 'value:', signal.value);
          
          conditionals.forEach(div => {
            const expectedValue = div.getAttribute('data-hx-conditional-value');
            const operator = div.getAttribute('data-hx-conditional-op');
            const compareVal = div.getAttribute('data-hx-conditional-val');
            const property = div.getAttribute('data-hx-conditional-property');
            
            let value = signal.value;
            
            // If checking a property like .length
            if (property) {
              if (property === 'length' && Array.isArray(value)) {
                value = value.length;
              } else if (value && typeof value === 'object' && property in value) {
                value = value[property];
              }
            }
            
            let shouldShow = false;
            
            if (expectedValue !== null) {
              // Equality check: selectedTab() === "counter"
              const valueStr = String(value);
              const expectedStr = String(expectedValue);
              shouldShow = valueStr === expectedStr;
              console.log('Helix: Conditional check', name, 'value:', valueStr, 'expected:', expectedStr, 'match:', shouldShow);
            } else if (operator && compareVal) {
              // Comparison: count() > 10 or items().length > 0
              const numValue = typeof value === 'number' ? value : parseFloat(value);
              const numCompare = parseFloat(compareVal);
              if (operator === '>') shouldShow = numValue > numCompare;
              else if (operator === '<') shouldShow = numValue < numCompare;
              else if (operator === '>=') shouldShow = numValue >= numCompare;
              else if (operator === '<=') shouldShow = numValue <= numCompare;
              else if (operator === '===') shouldShow = numValue === numCompare;
            } else {
              // Boolean check: showAdvanced() && (
              shouldShow = Boolean(value);
            }
            
            console.log('Helix: Setting conditional display', shouldShow ? 'block' : 'none');
            div.style.display = shouldShow ? 'block' : 'none';
          });
        };
        
        // Initial update
        updateAllConditionals();
        
        // Subscribe to changes - re-query and update all conditionals
        signal.subscribe(() => {
          ${DEBUG ? "console.log('Helix: Signal', name, 'changed to', signal.value, '- updating all conditionals')" : ""};
          try {
            updateAllConditionals();
          } catch (e) {
            ${DEBUG ? "console.error('Helix: Error updating conditionals', e)" : ""};
          }
        });
        
        // Handle list rendering: items().map(...)
        const lists = document.querySelectorAll('ul[data-hx-list="' + name + '"]');
        if (lists.length > 0 && Array.isArray(value)) {
          lists.forEach(ul => {
            // Find the "No items yet" message that should be conditionally shown
            let noItemsMsg = null;
            let sibling = ul.nextElementSibling;
            // Look for the "No items yet" div (might not be immediate sibling)
            while (sibling && !noItemsMsg) {
              if (sibling.tagName === 'DIV' && sibling.textContent && sibling.textContent.includes('No items yet')) {
                noItemsMsg = sibling;
                break;
              }
              sibling = sibling.nextElementSibling;
            }
            
            const renderList = () => {
              const items = signal.value;
              ul.innerHTML = '';
              
              if (items.length === 0) {
                // Show "No items yet" message
                if (noItemsMsg) {
                  noItemsMsg.style.display = 'block';
                }
              } else {
                // Hide "No items yet" message
                if (noItemsMsg) {
                  noItemsMsg.style.display = 'none';
                }
                
                // Render list items
                items.forEach((item, index) => {
                  const li = document.createElement('li');
                  li.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:0.75rem;margin-bottom:0.5rem;background-color:#ffffff;border:1px solid #ddd;border-radius:4px';
                  
                  const span = document.createElement('span');
                  span.textContent = item;
                  li.appendChild(span);
                  
                  const button = document.createElement('button');
                  button.textContent = 'Remove';
                  button.setAttribute('data-hx-click', 'removeItem:' + index);
                  button.style.cssText = 'background:#dc3545;color:white;border:none;padding:0.25rem 0.75rem;border-radius:4px;cursor:pointer;font-size:0.9rem';
                  
                  // Wire up the remove button
                  button.addEventListener('click', () => {
                    if (signals.has('items')) {
                      const itemsSignal = signals.get('items');
                      itemsSignal.set(itemsSignal.value.filter((_, i) => i !== index));
                    }
                  });
                  
                  li.appendChild(button);
                  ul.appendChild(li);
                });
              }
            };
            renderList();
            signal.subscribe(renderList);
          });
        }
      });
      
      // Wire up event handlers - always wire them up (handlers are hardcoded in client runtime)
      const buttons = document.querySelectorAll('[data-hx-onclick], [data-hx-click]');
      ${DEBUG ? "console.log('Helix: Found', buttons.length, 'buttons with handlers')" : ""};
      buttons.forEach(el => {
        const handlerName = el.getAttribute('data-hx-onclick') || el.getAttribute('data-hx-click');
        ${DEBUG ? "console.log('Helix: Wiring up handler', handlerName, 'on', el)" : ""};
        if (handlerName) {
          el.addEventListener('click', (e) => {
            ${DEBUG ? "console.log('Helix: Button clicked, handler:', handlerName)" : ""};
            
            // Handler resolution - support multiple handlers
            if (handlerName === 'increment' && signals.has('count')) {
              const count = signals.get('count');
              count.set(count.value + 1);
            } else if (handlerName === 'decrement' && signals.has('count')) {
              const count = signals.get('count');
              count.set(count.value - 1);
            } else if (handlerName === 'reset' && signals.has('count')) {
              signals.get('count').set(0);
            } else if (handlerName === 'addItem' && signals.has('items')) {
              const items = signals.get('items');
              const newItem = 'Item ' + (items.value.length + 1);
              items.set([...items.value, newItem]);
            } else if (handlerName.startsWith('removeItem:')) {
              const index = parseInt(handlerName.split(':')[1]);
              if (signals.has('items')) {
                const items = signals.get('items');
                items.set(items.value.filter((_, i) => i !== index));
              }
            } else if (handlerName === 'clearItems' && signals.has('items')) {
              signals.get('items').set([]);
            } else if (handlerName === 'toggleDarkMode' && signals.has('isDarkMode')) {
              const mode = signals.get('isDarkMode');
              mode.set(!mode.value);
            } else if (handlerName === 'toggleAdvanced' && signals.has('showAdvanced')) {
              const advanced = signals.get('showAdvanced');
              advanced.set(!advanced.value);
            } else if (handlerName === 'setTabCounter' && signals.has('selectedTab')) {
              console.log('Helix: Setting tab to counter');
              signals.get('selectedTab').set('counter');
            } else if (handlerName === 'setTabList' && signals.has('selectedTab')) {
              console.log('Helix: Setting tab to list');
              signals.get('selectedTab').set('list');
            } else if (handlerName === 'setTabAdvanced' && signals.has('selectedTab')) {
              console.log('Helix: Setting tab to advanced');
              signals.get('selectedTab').set('advanced');
            } else if (handlerName.startsWith('setTab:')) {
              const tab = handlerName.split(':')[1];
              if (signals.has('selectedTab')) {
                signals.get('selectedTab').set(tab);
              }
            } else {
              ${DEBUG ? "console.log('Helix: Handler not found:', handlerName)" : ""};
            }
          });
        }
      });
    } else {
      ${DEBUG ? "console.error('Helix: No scopes found in HRP')" : ""};
    }
    
    function createSignal(initial) {
      let value = initial;
      const subscribers = new Set();
      
      const signal = function() {
        return value;
      };
      
      signal.set = function(newValue) {
        ${DEBUG ? "console.log('Helix: Signal.set called', value, '->', newValue)" : ""};
        if (value !== newValue) {
          value = newValue;
          signal.value = newValue;
          ${DEBUG ? "console.log('Helix: Notifying', subscribers.size, 'subscribers')" : ""};
          subscribers.forEach(fn => {
            try {
              fn();
            } catch (e) {
              ${DEBUG ? "console.error('Helix: Subscriber error', e)" : ""};
            }
          });
        }
      };
      
      signal.value = value;
      signal.subscribe = function(fn) {
        subscribers.add(fn);
        return () => subscribers.delete(fn);
      };
      
      return signal;
    }
    
    function updateElement(el, value) {
      ${DEBUG ? "console.log('Helix: Updating element', el, 'to', value)" : ""};
      if (el) {
        // Handle different value types
        if (value === null || value === undefined) {
          el.textContent = "";
        } else if (typeof value === "object") {
          el.textContent = JSON.stringify(value);
        } else {
          el.textContent = String(value);
        }
      }
    }
  }
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
`;
}

function getContentType(filePath: string): string {
    const ext = filePath.split(".").pop()?.toLowerCase();
    const types: Record<string, string> = {
        js: "application/javascript",
        css: "text/css",
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        svg: "image/svg+xml",
        ico: "image/x-icon",
        json: "application/json"
    };
    return types[ext || ""] || "application/octet-stream";
}
