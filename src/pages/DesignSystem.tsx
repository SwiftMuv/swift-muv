// Development-only showcase of the shared components, imported through the library entry
// so a broken export shows up here first.
import { useState, type ReactNode } from "react";
import { AlertTriangle, MoreHorizontal, Truck } from "lucide-react";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
  Alert, AlertDescription, AlertTitle,
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
  Avatar, AvatarFallback, Badge,
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
  Button, Calendar, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, Checkbox,
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  Input, InputOTP, InputOTPGroup, InputOTPSlot, Label,
  Popover, PopoverContent, PopoverTrigger, Progress, RadioGroup, RadioGroupItem,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Separator,
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger,
  Skeleton, Slider, Switch, Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
  Tabs, TabsContent, TabsList, TabsTrigger, Textarea, ToggleGroup, ToggleGroupItem,
  Tooltip, TooltipContent, TooltipTrigger, toast,
} from "@/index";

const COLORS = [
  "background", "card", "primary", "primary-glow", "brand-orange", "brand-navy", "brand-navy-2", "secondary",
  "accent", "destructive", "border", "swift-success", "swift-warning", "swift-info",
];
const BUTTONS = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const;
const BADGES = ["default", "secondary", "outline", "destructive"] as const;

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-6 border-t py-10 lg:grid-cols-[12rem_1fr]">
    <h2 className="font-display text-xl font-semibold">{title}</h2>
    <div className="min-w-0 space-y-6">{children}</div>
  </section>
);

const DesignSystem = () => {
  const [day, setDay] = useState<Date | undefined>(new Date());
  return (
    <main className="mx-auto min-h-screen max-w-6xl bg-background px-6 py-12 text-foreground">
      <header className="pb-10">
        <h1 className="font-display text-4xl font-bold">SwiftMuv design system</h1>
        <p className="mt-2 text-muted-foreground">Colours, type and shared components, exactly as the app uses them.</p>
      </header>

      <Section title="Colours">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {COLORS.map((c) => (
            <li key={c}>
              <div className="h-16 rounded-lg border" style={{ backgroundColor: `hsl(var(--${c}))` }} />
              <p className="mt-1 text-sm text-muted-foreground">{c}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Type">
        <p className="font-display text-4xl font-bold">Move day, handled</p>
        <p className="font-display text-2xl font-semibold">Your driver is on the way</p>
        <p>Body text is set in DM Sans for addresses, prices and instructions.</p>
        <p className="text-sm text-muted-foreground">Secondary details use the muted colour.</p>
      </Section>

      <Section title="Actions">
        <div className="flex flex-wrap items-center gap-3">
          {BUTTONS.map((v) => <Button key={v} variant={v}>{v}</Button>)}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button><Button>Default</Button><Button size="lg">Large</Button>
          <Button size="icon" aria-label="Truck"><Truck /></Button><Button disabled>Disabled</Button>
        </div>
        <ToggleGroup type="single" defaultValue="van" className="justify-start" aria-label="Vehicle">
          <ToggleGroupItem value="pickup">Pickup</ToggleGroupItem>
          <ToggleGroupItem value="van">Cargo van</ToggleGroupItem>
          <ToggleGroupItem value="box">Box truck</ToggleGroupItem>
        </ToggleGroup>
      </Section>

      <Section title="Forms">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="ds-pickup">Pickup address</Label><Input id="ds-pickup" placeholder="123 Main St" /></div>
          <div className="space-y-2">
            <Label htmlFor="ds-size">Move size</Label>
            <Select defaultValue="medium">
              <SelectTrigger id="ds-size"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="small">Small</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="large">Large</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="ds-notes">Notes</Label><Textarea id="ds-notes" placeholder="Stairs, elevator, parking" /></div>
          <div className="flex items-center gap-2"><Checkbox id="ds-terms" defaultChecked /><Label htmlFor="ds-terms">I agree to the terms</Label></div>
          <div className="flex items-center gap-2"><Switch id="ds-online" defaultChecked /><Label htmlFor="ds-online">Available for jobs</Label></div>
          <RadioGroup defaultValue="today" aria-label="When">
            <div className="flex items-center gap-2"><RadioGroupItem value="today" id="ds-today" /><Label htmlFor="ds-today">Today</Label></div>
            <div className="flex items-center gap-2"><RadioGroupItem value="later" id="ds-later" /><Label htmlFor="ds-later">Schedule for later</Label></div>
          </RadioGroup>
          <InputOTP maxLength={4} aria-label="Code"><InputOTPGroup>{[0, 1, 2, 3].map((i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup></InputOTP>
          <Slider defaultValue={[40]} max={100} aria-label="Distance" className="sm:col-span-2" />
        </div>
        <Calendar mode="single" selected={day} onSelect={setDay} className="w-fit rounded-lg border" />
      </Section>

      <Section title="Content">
        <Card className="max-w-md">
          <CardHeader><CardTitle>Cargo van</CardTitle><CardDescription>Good for a studio or one-bedroom move.</CardDescription></CardHeader>
          <CardContent className="flex items-center gap-3">
            <Avatar><AvatarFallback>TD</AvatarFallback></Avatar><span>Test Driver</span><Badge variant="secondary">Pro Verified</Badge>
          </CardContent>
          <CardFooter><Button className="w-full">Book this van</Button></CardFooter>
        </Card>
        <div className="flex flex-wrap gap-2">{BADGES.map((v) => <Badge key={v} variant={v}>{v}</Badge>)}</div>
        <Table>
          <TableHeader><TableRow><TableHead>Move</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
          <TableBody>
            <TableRow><TableCell>Example move A</TableCell><TableCell>Completed</TableCell><TableCell className="text-right">$80.00</TableCell></TableRow>
            <TableRow><TableCell>Example move B</TableCell><TableCell>In transit</TableCell><TableCell className="text-right">$120.00</TableCell></TableRow>
          </TableBody>
        </Table>
        <Accordion type="single" collapsible defaultValue="a">
          <AccordionItem value="a"><AccordionTrigger>What happens on move day?</AccordionTrigger><AccordionContent>Your driver arrives, loads and drives to the drop-off.</AccordionContent></AccordionItem>
          <AccordionItem value="b"><AccordionTrigger>Can I track the driver?</AccordionTrigger><AccordionContent>Yes, on the live map.</AccordionContent></AccordionItem>
        </Accordion>
      </Section>

      <Section title="Feedback">
        <Alert><Truck className="h-4 w-4" /><AlertTitle>Driver assigned</AlertTitle><AlertDescription>You can follow the trip on the map.</AlertDescription></Alert>
        <Alert variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertTitle>Payment failed</AlertTitle><AlertDescription>Try another card.</AlertDescription></Alert>
        <Progress value={60} aria-label="Trip progress" />
        <div className="space-y-2" aria-hidden><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
        <Button variant="outline" onClick={() => toast.success("Booking saved")}>Show message</Button>
      </Section>

      <Section title="Navigation">
        <Breadcrumb><BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink href="#">Bookings</BreadcrumbLink></BreadcrumbItem><BreadcrumbSeparator /><BreadcrumbItem><BreadcrumbPage>Receipt</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList></Breadcrumb>
        <Separator />
        <Tabs defaultValue="active"><TabsList><TabsTrigger value="active">Active</TabsTrigger><TabsTrigger value="past">Past</TabsTrigger></TabsList>
          <TabsContent value="active">One move in progress.</TabsContent><TabsContent value="past">Completed moves appear here.</TabsContent></Tabs>
      </Section>

      <Section title="Overlays">
        <div className="flex flex-wrap gap-3">
          <Dialog><DialogTrigger asChild><Button variant="outline">Open dialog</Button></DialogTrigger>
            <DialogContent><DialogHeader><DialogTitle>Move details</DialogTitle><DialogDescription>A dialog for focused tasks.</DialogDescription></DialogHeader></DialogContent></Dialog>
          <AlertDialog><AlertDialogTrigger asChild><Button variant="outline">Confirm action</Button></AlertDialogTrigger>
            <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Cancel this move?</AlertDialogTitle><AlertDialogDescription>This example changes nothing.</AlertDialogDescription></AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>Keep move</AlertDialogCancel><AlertDialogAction>Cancel move</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
          <Sheet><SheetTrigger asChild><Button variant="outline">Open side panel</Button></SheetTrigger>
            <SheetContent><SheetHeader><SheetTitle>Filters</SheetTitle><SheetDescription>A panel for secondary controls.</SheetDescription></SheetHeader></SheetContent></Sheet>
          <Popover><PopoverTrigger asChild><Button variant="outline">Open popover</Button></PopoverTrigger><PopoverContent>Short extra detail.</PopoverContent></Popover>
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="More options"><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent><DropdownMenuItem>View receipt</DropdownMenuItem><DropdownMenuItem>Contact driver</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          <Tooltip><TooltipTrigger asChild><Button variant="outline">Hover for tip</Button></TooltipTrigger><TooltipContent>Helpful hint</TooltipContent></Tooltip>
        </div>
      </Section>
    </main>
  );
};

export default DesignSystem;
