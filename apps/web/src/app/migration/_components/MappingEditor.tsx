'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Settings2 } from 'lucide-react';

export function MappingEditor({ source }: { source: string }) {
  const fields = [
    { source: 'Name', target: 'name', type: 'String', status: 'mapped' },
    { source: 'Serial Number', target: 'serialNumber', type: 'String', status: 'mapped' },
    { source: 'Location', target: 'siteId', type: 'Relation', status: 'suggested' },
    { source: 'Purchase Price', target: 'purchaseCost', type: 'Number', status: 'unmapped' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Settings2 className="mr-2 h-5 w-5 text-blue-500" />
          Field Mapping Editor
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Source Field ({source})</TableHead>
              <TableHead className="w-[50px]"></TableHead>
              <TableHead>Target System Field</TableHead>
              <TableHead>Transformation</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(Array.isArray(fields) ? fields : (fields?.data && Array.isArray(fields.data) ? fields.data : [])).map((field, i) => (
              <TableRow key={i}>
                <TableCell className="font-mono text-sm font-medium">{field.source}</TableCell>
                <TableCell><ArrowRight className="h-4 w-4 text-slate-300" /></TableCell>
                <TableCell>
                  <Select defaultValue={field.target}>
                    <SelectTrigger className="w-[200px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="name">Asset Name</SelectItem>
                      <SelectItem value="serialNumber">Serial Number</SelectItem>
                      <SelectItem value="siteId">Site ID</SelectItem>
                      <SelectItem value="purchaseCost">Purchase Cost</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Select defaultValue="none">
                    <SelectTrigger className="w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      <SelectItem value="lowercase">Lowercase</SelectItem>
                      <SelectItem value="uppercase">Uppercase</SelectItem>
                      <SelectItem value="date">Parse Date</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Badge variant={field.status === 'mapped' ? 'default' : field.status === 'suggested' ? 'secondary' : 'outline'} className={field.status === 'mapped' ? 'bg-emerald-500 hover:bg-emerald-600' : ''}>
                    {field.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
