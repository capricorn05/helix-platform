import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { findRoutes } from "./router.js";
import { compile } from "@helix/compiler";
import { embedHRP } from "@helix/compiler";

const OUTLET_REGEX = /<Outlet\s*\/?>/gi;

/**
 * Build the Helix app for production
 */
export async function buildApp(outputDir: string = ".helix"): Promise<void> {
  console.log("🏗️  Building Helix app for production...\n");
  
  // Ensure output directory exists
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }
  
  // Set production mode
  process.env.NODE_ENV = "production";
  
  // Find all routes
  const routes = findRoutes("app/routes");
  console.log(`📁 Found ${routes.length} routes`);
  
  const buildId = `prod-${Date.now()}`;
  const routeManifest: Record<string, string> = {};
  
  // Build each route
  for (const route of routes) {
    if (route.type !== "page") continue;
    
    try {
      console.log(`  ✓ Building ${route.pattern}...`);
      
      // Find layout if exists
      const layoutRoute = routes.find(r => r.type === "layout" && r.pattern === "/");
      
      // Read and compile route
      const routeSource = readFileSync(route.file, "utf-8");
      const routeTemplate = compile(routeSource, buildId);
      
      let html = routeTemplate.html;
      const hrp = routeTemplate.hrp;
      
      // Apply layout if exists
      if (layoutRoute) {
        const layoutSource = readFileSync(layoutRoute.file, "utf-8");
        const layoutTemplate = compile(layoutSource, buildId);
        let layoutHtml = layoutTemplate.html;
        
        // Replace <Outlet /> with route content
        layoutHtml = layoutHtml.replace(OUTLET_REGEX, html);
        
        // Merge HRP
        const mergedHRP = mergeHRP(layoutTemplate.hrp, hrp);
        const hrpScript = embedHRP(mergedHRP);
        const clientScript = '<script src="/_hx/client.js"></script>';
        
        html = layoutHtml;
        if (!html.includes('data-hx="hrp"')) {
          html = html + '\n' + hrpScript;
        }
        if (!html.includes('client.js')) {
          html = html + '\n' + clientScript;
        }
      } else {
        // No layout - wrap with basic HTML
        html = wrapWithHTML(html, hrp);
      }
      
      // Generate output path
      const outputPath = route.pattern === "/" 
        ? join(outputDir, "index.html")
        : join(outputDir, route.pattern.replace(/^\//, ""), "index.html");
      
      // Ensure directory exists
      mkdirSync(dirname(outputPath), { recursive: true });
      
      // Write HTML
      writeFileSync(outputPath, html, "utf-8");
      routeManifest[route.pattern] = outputPath;
      
    } catch (error) {
      console.error(`  ✗ Error building ${route.pattern}:`, error);
      throw error;
    }
  }
  
  // Build client runtime
  console.log("\n📦 Building client runtime...");
  const clientRuntime = getProductionClientRuntime();
  const clientRuntimePath = join(outputDir, "_hx", "client.js");
  mkdirSync(dirname(clientRuntimePath), { recursive: true });
  writeFileSync(clientRuntimePath, clientRuntime, "utf-8");
  console.log("  ✓ Client runtime built");
  
  // Copy static assets
  if (existsSync("public")) {
    console.log("\n📋 Copying static assets...");
    copyDir("public", join(outputDir, "_static"));
    console.log("  ✓ Static assets copied");
  }
  
  // Write manifest
  const manifestPath = join(outputDir, "manifest.json");
  writeFileSync(manifestPath, JSON.stringify({
    buildId,
    routes: routeManifest,
    timestamp: new Date().toISOString()
  }, null, 2), "utf-8");
  
  console.log(`\n✅ Build complete! Output: ${outputDir}`);
  console.log(`   Build ID: ${buildId}`);
}

function mergeHRP(layoutHRP: any, pageHRP: any): any {
  return {
    v: pageHRP.v || layoutHRP.v || 1,
    buildId: pageHRP.buildId || layoutHRP.buildId || "prod",
    scopes: [...(layoutHRP.scopes || []), ...(pageHRP.scopes || [])]
  };
}

function wrapWithHTML(html: string, hrp: any): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Helix App</title>
</head>
<body>
${html}
${embedHRP(hrp)}
<script src="/_hx/client.js"></script>
</body>
</html>`;
}

function copyDir(src: string, dest: string): void {
  if (!existsSync(dest)) {
    mkdirSync(dest, { recursive: true });
  }
  
  const entries = readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      const content = readFileSync(srcPath);
      writeFileSync(destPath, content);
    }
  }
}

function getProductionClientRuntime(): string {
  // Production version - no debug logs, minified
  return `
(function() {
  'use strict';
  function init() {
    const signals = new Map();
    const hrpScript = document.querySelector('script[data-hx="hrp"]');
    if (!hrpScript) return;
    
    let hrp;
    try {
      hrp = JSON.parse(hrpScript.textContent);
    } catch (e) {
      return;
    }
    
    let scope = null;
    if (hrp.scopes) {
      for (let i = 0; i < hrp.scopes.length; i++) {
        const s = hrp.scopes[i];
        if (s.signals && Object.keys(s.signals).length > 0) {
          scope = s;
          break;
        }
      }
      if (!scope && hrp.scopes[0]) {
        scope = hrp.scopes[0];
      }
    }
    
    if (scope) {
      Object.entries(scope.signals || {}).forEach(([name, value]) => {
        const signal = createSignal(value);
        signals.set(name, signal);
        
        const spans = document.querySelectorAll('span[data-hx-signal="' + name + '"]');
        spans.forEach(span => {
          const property = span.getAttribute('data-hx-property');
          let displayValue = value;
          if (property === 'length' && Array.isArray(value)) {
            displayValue = value.length;
          }
          updateElement(span, displayValue);
          signal.subscribe(() => {
            let newValue = signal.value;
            if (property === 'length' && Array.isArray(newValue)) {
              newValue = newValue.length;
            }
            updateElement(span, newValue);
          });
        });
        
        const ternaries = document.querySelectorAll('span[data-hx-ternary="' + name + '"]');
        ternaries.forEach(span => {
          const trueValue = span.getAttribute('data-hx-true');
          const falseValue = span.getAttribute('data-hx-false');
          if (trueValue !== null && falseValue !== null) {
            const updateTernary = () => {
              span.textContent = signal.value ? trueValue : falseValue;
            };
            updateTernary();
            signal.subscribe(updateTernary);
          }
        });
        
        const updateAllConditionals = () => {
          const conditionals = document.querySelectorAll('div[data-hx-conditional="' + name + '"]');
          conditionals.forEach(div => {
            const expectedValue = div.getAttribute('data-hx-conditional-value');
            const operator = div.getAttribute('data-hx-conditional-op');
            const compareVal = div.getAttribute('data-hx-conditional-val');
            const property = div.getAttribute('data-hx-conditional-property');
            
            let value = signal.value;
            if (property) {
              if (property === 'length' && Array.isArray(value)) {
                value = value.length;
              } else if (value && typeof value === 'object' && property in value) {
                value = value[property];
              }
            }
            
            let shouldShow = false;
            if (expectedValue !== null) {
              shouldShow = String(value) === String(expectedValue);
            } else if (operator && compareVal) {
              const numValue = typeof value === 'number' ? value : parseFloat(value);
              const numCompare = parseFloat(compareVal);
              if (operator === '>') shouldShow = numValue > numCompare;
              else if (operator === '<') shouldShow = numValue < numCompare;
              else if (operator === '>=') shouldShow = numValue >= numCompare;
              else if (operator === '<=') shouldShow = numValue <= numCompare;
            } else {
              shouldShow = Boolean(value);
            }
            div.style.display = shouldShow ? 'block' : 'none';
          });
        };
        
        updateAllConditionals();
        signal.subscribe(updateAllConditionals);
        
        const lists = document.querySelectorAll('ul[data-hx-list="' + name + '"]');
        if (lists.length > 0 && Array.isArray(value)) {
          lists.forEach(ul => {
            const renderList = () => {
              const items = signal.value;
              ul.innerHTML = '';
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
                button.addEventListener('click', () => {
                  if (signals.has('items')) {
                    const itemsSignal = signals.get('items');
                    itemsSignal.set(itemsSignal.value.filter((_, i) => i !== index));
                  }
                });
                li.appendChild(button);
                ul.appendChild(li);
              });
            };
            renderList();
            signal.subscribe(renderList);
          });
        }
      });
      
      const buttons = document.querySelectorAll('[data-hx-onclick], [data-hx-click]');
      buttons.forEach(el => {
        const handlerName = el.getAttribute('data-hx-onclick') || el.getAttribute('data-hx-click');
        if (handlerName) {
          el.addEventListener('click', (e) => {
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
              signals.get('selectedTab').set('counter');
            } else if (handlerName === 'setTabList' && signals.has('selectedTab')) {
              signals.get('selectedTab').set('list');
            } else if (handlerName === 'setTabAdvanced' && signals.has('selectedTab')) {
              signals.get('selectedTab').set('advanced');
            }
          });
        }
      });
    }
    
    function createSignal(initial) {
      let value = initial;
      const subscribers = new Set();
      const signal = function() {
        return value;
      };
      signal.set = function(newValue) {
        if (value !== newValue) {
          value = newValue;
          signal.value = newValue;
          subscribers.forEach(fn => {
            try {
              fn();
            } catch (e) {
              console.error('Signal subscriber error:', e);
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
      if (el) {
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
`.replace(/\s+/g, ' ').trim();
}
