import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { file_url } = await req.json();

    if (!file_url) {
      return Response.json({ error: 'file_url is required' }, { status: 400 });
    }

    // Fetch the file
    const fileResponse = await fetch(file_url);
    const fileContent = await fileResponse.text();

    // Parse CSV
    const lines = fileContent.split('\n').filter(line => line.trim());
    
    if (lines.length < 2) {
      return Response.json({ error: 'الملف فارغ أو لا يحتوي على بيانات' }, { status: 400 });
    }

    // Remove BOM if present and parse headers
    const firstLine = lines[0].replace(/^\uFEFF/, '');
    const headers = firstLine.split(',').map(h => h.trim());

    // Parse data rows
    const data = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // Parse CSV line handling quoted values
      const values = [];
      let currentValue = '';
      let insideQuotes = false;

      for (let j = 0; j < line.length; j++) {
        const char = line[j];
        
        if (char === '"') {
          insideQuotes = !insideQuotes;
        } else if (char === ',' && !insideQuotes) {
          values.push(currentValue.trim());
          currentValue = '';
        } else {
          currentValue += char;
        }
      }
      values.push(currentValue.trim());

      // Create row object
      const row = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || '';
      });

      data.push(row);
    }

    // Reverse the array to maintain the order from the file (first row should be first)
    return Response.json(data.reverse());
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});