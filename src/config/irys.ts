import { WebUploader } from "@irys/web-upload";
import { WebEthereum } from "@irys/web-upload-ethereum";
import { BrowserProvider } from "ethers";

export const getIrysUploader = async (walletClient: any) => {
  if (!walletClient) {
    throw new Error("Wallet not connected");
  }

  try {
    // Create ethers provider from wallet client
    const provider = new BrowserProvider(walletClient);
    const signer = await provider.getSigner();

    // Initialize Irys uploader with devnet
    const irysUploader = await WebUploader(WebEthereum)
      .withProvider(provider)
      .devnet();

    return irysUploader;
  } catch (error) {
    console.error("Error initializing Irys uploader:", error);
    throw error;
  }
};

export const uploadToIrys = async (
  walletClient: any,
  data: string | File,
  tags?: { name: string; value: string }[]
) => {
  try {
    const irysUploader = await getIrysUploader(walletClient);

    // Convert File to Buffer if needed
    let uploadData: string | Buffer;
    if (data instanceof File) {
      const arrayBuffer = await data.arrayBuffer();
      uploadData = Buffer.from(arrayBuffer);
    } else {
      uploadData = data;
    }

    // Upload data with optional tags
    const receipt = await irysUploader.upload(uploadData, {
      tags: tags || [],
    });

    console.log(`Data uploaded to Irys: https://gateway.irys.xyz/${receipt.id}`);
    return {
      id: receipt.id,
      url: `https://gateway.irys.xyz/${receipt.id}`,
      receipt,
    };
  } catch (error) {
    console.error("Error uploading to Irys:", error);
    throw error;
  }
};

export const fundIrysAccount = async (walletClient: any, amount: number) => {
  try {
    const irysUploader = await getIrysUploader(walletClient);
    const fundTx = await irysUploader.fund(irysUploader.utils.toAtomic(amount));
    
    console.log(
      `Successfully funded ${irysUploader.utils.fromAtomic(fundTx.quantity)} ${irysUploader.token}`
    );
    
    return fundTx;
  } catch (error) {
    console.error("Error funding Irys account:", error);
    throw error;
  }
};

export const getIrysBalance = async (walletClient: any) => {
  try {
    const irysUploader = await getIrysUploader(walletClient);
    const balance = await irysUploader.getBalance();
    
    return {
      atomic: balance,
      formatted: irysUploader.utils.fromAtomic(balance),
      token: irysUploader.token,
    };
  } catch (error) {
    console.error("Error getting Irys balance:", error);
    throw error;
  }
};
