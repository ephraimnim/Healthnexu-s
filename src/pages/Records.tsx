import { useState, useEffect } from "react";
import { useAccount, useWalletClient } from "wagmi";
import { Upload, FileText, Download, Eye, Trash2, FileImage, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { uploadToIrys } from "@/config/irys";
import Navbar from "@/components/Navbar";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface MedicalRecord {
  id: string;
  name: string;
  type: string;
  date: string;
  fileName: string;
  fileType: string;
  irysId: string; // Irys transaction ID
  irysUrl: string; // Gateway URL
  isPermanent: boolean; // Permanent or temporary storage
  createdAt: number; // Timestamp for auto-archive calculation
}

export default function Records() {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [recordName, setRecordName] = useState("");
  const [recordType, setRecordType] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewRecord, setPreviewRecord] = useState<MedicalRecord | null>(null);
  const [isPermanent, setIsPermanent] = useState(false);
  const [autoArchiveMonths, setAutoArchiveMonths] = useState(6); // Default 6 months

  // Load records from localStorage when address changes
  useEffect(() => {
    if (address) {
      const saved = localStorage.getItem(`health-nexus-records-${address}`);
      if (saved) {
        setRecords(JSON.parse(saved));
      } else {
        setRecords([]);
      }
    }
  }, [address]);

  // Save records to localStorage whenever they change
  useEffect(() => {
    if (address) {
      localStorage.setItem(`health-nexus-records-${address}`, JSON.stringify(records));
    }
  }, [records, address]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = [
        'application/pdf',
        'image/jpeg',
        'image/jpg',
        'image/png',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain',
      ];
      
      if (!allowedTypes.includes(file.type)) {
        toast({
          title: "Invalid File Type",
          description: "Only PDF, JPEG, PNG, Word documents, and text files are allowed.",
          variant: "destructive",
        });
        return;
      }
      
      setSelectedFile(file);
    }
  };

  const handleFileUpload = async () => {
    if (!isConnected || !address) {
      toast({
        title: "Not Signed In",
        description: "Please sign in with your wallet to upload records.",
        variant: "destructive",
      });
      return;
    }

    if (!walletClient) {
      toast({
        title: "Wallet Not Ready",
        description: "Please ensure your wallet is connected.",
        variant: "destructive",
      });
      return;
    }

    if (!selectedFile || !recordName || !recordType) {
      toast({
        title: "Missing Information",
        description: "Please provide record name, type, and select a file.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    try {
      // Upload file to Irys datachain
      const tags = [
        { name: "Content-Type", value: selectedFile.type },
        { name: "App-Name", value: "HealthNexus" },
        { name: "Record-Name", value: recordName },
        { name: "Record-Type", value: recordType },
        { name: "Upload-Date", value: new Date().toISOString() },
        { name: "Owner", value: address },
      ];

      const result = await uploadToIrys(walletClient, selectedFile, tags);
        
      const newRecord: MedicalRecord = {
        id: result.id,
        name: recordName,
        type: recordType,
        date: new Date().toLocaleDateString(),
        fileName: selectedFile.name,
        fileType: selectedFile.type,
        irysId: result.id,
        irysUrl: result.url,
        isPermanent: isPermanent,
        createdAt: Date.now(),
      };

      setRecords([newRecord, ...records]);
        
      toast({
        title: "Record Uploaded to Irys",
        description: "Your medical record has been stored on the datachain.",
      });

      // Reset form
      setRecordName("");
      setRecordType("");
      setSelectedFile(null);
      setIsPermanent(false);
      const fileInput = document.getElementById("file") as HTMLInputElement;
      if (fileInput) fileInput.value = "";
      setUploading(false);
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Upload Failed",
        description: error instanceof Error ? error.message : "Failed to upload record to Irys. Please try again.",
        variant: "destructive",
      });
      setUploading(false);
    }
  };

  const handleDownload = (record: MedicalRecord) => {
    const link = document.createElement('a');
    link.href = record.irysUrl;
    link.download = record.fileName;
    link.target = '_blank';
    link.click();
  };

  const handleView = (record: MedicalRecord) => {
    window.open(record.irysUrl, '_blank');
  };

  const handleDelete = (id: string) => {
    setRecords(records.filter(r => r.id !== id));
    toast({
      title: "Record Deleted",
      description: "The medical record has been removed.",
    });
  };

  // Auto-archive temporary records based on timeframe
  useEffect(() => {
    if (!address || records.length === 0) return;

    const archiveThreshold = autoArchiveMonths * 30 * 24 * 60 * 60 * 1000; // Convert months to milliseconds
    const now = Date.now();

    const updatedRecords = records.map(record => {
      if (!record.isPermanent && record.createdAt) {
        const age = now - record.createdAt;
        if (age >= archiveThreshold) {
          return { ...record, isPermanent: true };
        }
      }
      return record;
    });

    // Only update if there were changes
    if (JSON.stringify(updatedRecords) !== JSON.stringify(records)) {
      setRecords(updatedRecords);
      toast({
        title: "Records Auto-Archived",
        description: "Some temporary records have been moved to permanent storage.",
      });
    }
  }, [address, records, autoArchiveMonths, toast]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
      <Navbar />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Medical Records</h1>
          <p className="text-gray-600 dark:text-gray-300">Upload and manage your medical documents</p>
        </div>

        {!isConnected ? (
          <Card className="rounded-2xl shadow-sm border-2 border-gray-200 dark:border-gray-700">
            <CardContent className="p-12 text-center">
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                Sign In Required
              </h3>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                Please sign in with your wallet to access your medical records
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Upload Section */}
            <div className="lg:col-span-1">
              <Card className="rounded-2xl shadow-sm border-2 border-gray-200 dark:border-gray-700">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Upload className="w-5 h-5 text-teal-600" />
                    Upload Record
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="recordName">Record Name</Label>
                    <Input
                      id="recordName"
                      placeholder="e.g., Blood Test Results"
                      value={recordName}
                      onChange={(e) => setRecordName(e.target.value)}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <Label htmlFor="recordType">Record Type</Label>
                    <Input
                      id="recordType"
                      placeholder="e.g., Lab Report, X-Ray"
                      value={recordType}
                      onChange={(e) => setRecordType(e.target.value)}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <Label htmlFor="file">Select File</Label>
                    <Input
                      id="file"
                      type="file"
                      onChange={handleFileSelect}
                      disabled={uploading}
                      className="mt-1"
                      accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.txt"
                    />
                    {selectedFile && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Selected: {selectedFile.name}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-gray-700">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Label htmlFor="permanent-toggle" className="cursor-pointer">
                          Permanent Storage
                        </Label>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Info className="w-4 h-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-help" />
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              <p className="text-sm">
                                <strong>Temporary:</strong> Records can be deleted and will auto-archive to permanent after the selected timeframe.
                                <br /><br />
                                <strong>Permanent:</strong> Records cannot be deleted and are kept indefinitely for critical medical history.
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      <Switch
                        id="permanent-toggle"
                        checked={isPermanent}
                        onCheckedChange={setIsPermanent}
                      />
                    </div>

                    {!isPermanent && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-sm">Auto-Archive After</Label>
                          <span className="text-sm font-semibold text-teal-600">
                            {autoArchiveMonths} {autoArchiveMonths === 1 ? 'month' : 'months'}
                          </span>
                        </div>
                        <div className="relative pt-1">
                          <input
                            type="range"
                            min="3"
                            max="12"
                            step="1"
                            value={autoArchiveMonths}
                            onChange={(e) => setAutoArchiveMonths(Number(e.target.value))}
                            className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-teal-600"
                            style={{
                              background: `linear-gradient(to right, rgb(13 148 136) 0%, rgb(13 148 136) ${((autoArchiveMonths - 3) / 9) * 100}%, rgb(229 231 235) ${((autoArchiveMonths - 3) / 9) * 100}%, rgb(229 231 235) 100%)`
                            }}
                          />
                          <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                            <span>3mo</span>
                            <span>6mo</span>
                            <span>9mo</span>
                            <span>1yr</span>
                          </div>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Temporary records will automatically become permanent after this duration.
                        </p>
                      </div>
                    )}
                  </div>

                  <Button
                    onClick={handleFileUpload}
                    disabled={uploading || !recordName || !recordType || !selectedFile}
                    className="w-full bg-teal-600 hover:bg-teal-700 text-white rounded-lg"
                  >
                    {uploading ? (
                      <>
                        <Upload className="w-4 h-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Upload Record
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Records List */}
            <div className="lg:col-span-2">
              <Card className="rounded-2xl shadow-sm border-2 border-gray-200 dark:border-gray-700">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-teal-600" />
                    Your Records ({records.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {records.length === 0 ? (
                    <div className="text-center py-12">
                      <FileText className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                      <p className="text-gray-500 dark:text-gray-400">No records uploaded yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {records.map((record) => (
                        <div
                          key={record.id}
                          className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h4 className="font-semibold text-gray-900 dark:text-white">{record.name}</h4>
                              {record.isPermanent && (
                                <span className="px-2 py-0.5 text-xs font-medium bg-teal-100 dark:bg-teal-900 text-teal-700 dark:text-teal-300 rounded-full">
                                  Permanent
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {record.type} • {record.date}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setPreviewRecord(record)}
                              className="text-teal-600 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-900"
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDownload(record)}
                              className="text-teal-600 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-900"
                            >
                              <Download className="w-4 h-4" />
                            </Button>
                            {!record.isPermanent && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDelete(record.id)}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Preview Modal */}
        {previewRecord && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setPreviewRecord(null)}>
            <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">{previewRecord.name}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{previewRecord.type} • {previewRecord.date}</p>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => setPreviewRecord(null)}
                  className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                >
                  ✕
                </Button>
              </div>
              <div className="p-6 overflow-auto max-h-[calc(90vh-120px)]">
                {previewRecord.fileType.startsWith('image/') ? (
                  <img src={previewRecord.irysUrl} alt={previewRecord.name} className="w-full h-auto rounded-lg" />
                ) : previewRecord.fileType === 'application/pdf' ? (
                  <iframe src={previewRecord.irysUrl} className="w-full h-[600px] rounded-lg" title={previewRecord.name} />
                ) : (
                  <div className="text-center py-12">
                    <FileImage className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <p className="text-gray-500 dark:text-gray-400 mb-4">Preview not available for this file type</p>
                    <Button
                      onClick={() => handleView(previewRecord)}
                      className="bg-teal-600 hover:bg-teal-700 text-white"
                    >
                      Open in New Tab
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
